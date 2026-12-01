// Regresion de las reglas de la Fase 0 (ver revolab-plan-producto.md).
// Corre contra una BD real con las migraciones aplicadas (local: el
// contenedor Docker de desarrollo). Crea sus propios datos y los borra.
//   cd backend && pnpm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import prisma from '../src/config/db.js';
import { ensureCourseAccess } from '../src/services/enrollment.js';
import { getCourseExam, submitCourseExam } from '../src/services/quiz.js';
import { completeLesson } from '../src/services/lessons.js';
import { removeModule, getCourseStudents } from '../src/services/instructor-courses.js';
import { getCertificatePdf } from '../src/services/certificates.js';
import { checkUpload } from '../src/validations/upload.js';
import * as r2 from '../src/integrations/storage/r2-storage.js';

const tag = `f0-${Date.now()}`;
const ids = { users: [], courses: [] };
let student;
let otherStudent;
let owner;
let otherInstructor;

async function makeUser(role, name) {
  const user = await prisma.user.create({
    data: { email: `${tag}-${name}@rompecabeza.cl`, nombre: name, role, passwordHash: 'x' },
  });
  ids.users.push(user.id);
  return user;
}

// Curso con N lecciones y, opcionalmente, examen final de 1 pregunta.
async function makeCourse({ status = 'PUBLISHED', lessons = 2, withExam = false, title } = {}) {
  const slug = `${tag}-${ids.courses.length}`;
  const course = await prisma.course.create({
    data: {
      slug,
      title: title ?? `Curso ${slug}`,
      description: 'test',
      status,
      autoCertificate: true,
      instructorId: owner.id,
      modules: {
        create: {
          title: 'M1',
          slug: 'modulo-1',
          order: 0,
          lessons: {
            create: Array.from({ length: lessons }, (_, i) => ({
              title: `L${i + 1}`,
              slug: `leccion-${i + 1}`,
              order: i,
            })),
          },
        },
      },
      ...(withExam && {
        finalExam: {
          create: {
            kind: 'FINAL_EXAM',
            title: 'Examen',
            questions: {
              create: {
                text: '¿2+2?',
                order: 0,
                options: {
                  create: [
                    { label: '4', isCorrect: true, order: 0 },
                    { label: '5', isCorrect: false, order: 1 },
                  ],
                },
              },
            },
          },
        },
      }),
    },
    include: {
      modules: { include: { lessons: { orderBy: { order: 'asc' } } } },
      finalExam: { include: { questions: { include: { options: true } } } },
    },
  });
  ids.courses.push(course.id);
  return course;
}

const lessonIds = (course) => course.modules.flatMap((m) => m.lessons.map((l) => l.id));
const correctAnswers = (course) =>
  Object.fromEntries(
    course.finalExam.questions.map((q) => [q.id, q.options.find((o) => o.isCorrect).id]),
  );

before(async () => {
  owner = await makeUser('INSTRUCTOR', 'owner');
  otherInstructor = await makeUser('INSTRUCTOR', 'other');
  student = await makeUser('STUDENT', 'student');
  otherStudent = await makeUser('STUDENT', 'student2');
});

after(async () => {
  const where = { courseId: { in: ids.courses } };
  await prisma.certificate.deleteMany({ where });
  await prisma.quizAttempt.deleteMany({ where: { userId: { in: ids.users } } });
  await prisma.enrollment.deleteMany({ where });
  await prisma.lessonProgress.deleteMany({ where: { userId: { in: ids.users } } });
  await prisma.course.deleteMany({ where: { id: { in: ids.courses } } });
  await prisma.user.deleteMany({ where: { id: { in: ids.users } } });
  await prisma.$disconnect();
});

test('0.2 un curso en borrador no es accesible para alumnos, si para su dueño', async () => {
  const draft = await makeCourse({ status: 'DRAFT' });
  const asStudent = await ensureCourseAccess({ userId: student.id, role: 'STUDENT', course: draft });
  assert.equal(asStudent.allowed, false);
  assert.equal(asStudent.reason, 'NOT_PUBLISHED');

  const asOwner = await ensureCourseAccess({ userId: owner.id, role: 'INSTRUCTOR', course: draft });
  assert.equal(asOwner.allowed, true);

  const enrollment = await prisma.enrollment.findFirst({
    where: { userId: student.id, courseId: draft.id },
  });
  assert.equal(enrollment, null, 'no debe auto-inscribir en un borrador');
});

test('0.3 el examen se bloquea hasta completar todas las lecciones y luego certifica', async () => {
  const course = await makeCourse({ withExam: true });
  const blocked = await getCourseExam(course.slug, student.id, 'STUDENT');
  assert.equal(blocked.accessDenied, true);

  const early = await submitCourseExam(course.slug, student.id, correctAnswers(course), 'STUDENT');
  assert.equal(early.accessDenied, true, 'tampoco se puede enviar saltandose la UI');

  for (const lessonId of lessonIds(course)) await completeLesson(lessonId, student.id, 'STUDENT');
  const exam = await getCourseExam(course.slug, student.id, 'STUDENT');
  assert.equal(exam.accessDenied, undefined);

  const result = await submitCourseExam(course.slug, student.id, correctAnswers(course), 'STUDENT');
  assert.equal(result.passed, true);
  assert.ok(result.certificateId, 'aprobar con el curso completo emite certificado');
});

test('0.3 un curso sin examen certifica al completar la ultima leccion', async () => {
  const course = await makeCourse({ lessons: 2 });
  const [first, second] = lessonIds(course);
  const partial = await completeLesson(first, student.id, 'STUDENT');
  assert.equal(partial.certificateId, null);
  const done = await completeLesson(second, student.id, 'STUDENT');
  assert.equal(done.courseStatus, 'COMPLETED');
  assert.ok(done.certificateId);
});

test('0.4 borrar un modulo ajeno via un curso propio no toca nada', async () => {
  const victim = await makeCourse({ lessons: 1 });
  const [lessonId] = lessonIds(victim);
  await completeLesson(lessonId, otherStudent.id, 'STUDENT');

  const ownCourse = await prisma.course.create({
    data: { slug: `${tag}-own`, title: 'Propio', description: '', instructorId: otherInstructor.id },
  });
  ids.courses.push(ownCourse.id);

  const result = await removeModule(ownCourse.slug, victim.modules[0].id, otherInstructor.id);
  assert.equal(result, null);
  const progress = await prisma.lessonProgress.count({ where: { lessonId } });
  assert.equal(progress, 1, 'el progreso del alumno sigue intacto');
});

test('0.5 la vista de estudiantes funciona con intentos de examen', async () => {
  const course = await makeCourse({ withExam: true, lessons: 1 });
  for (const lessonId of lessonIds(course)) await completeLesson(lessonId, student.id, 'STUDENT');
  await submitCourseExam(course.slug, student.id, {}, 'STUDENT'); // reprueba
  const view = await getCourseStudents(course.slug, owner.id);
  assert.equal(view.students.length, 1);
  assert.deepEqual(view.students[0].examResult, { score: 0, passed: false });
});

test('0.7 uploads: tipos y tamaños', () => {
  assert.equal(checkUpload('avatar', { type: 'image/png', size: 1000 }), null);
  assert.equal(checkUpload('avatar', { type: 'text/html', size: 10 }).status, 415);
  assert.equal(checkUpload('avatar', { type: 'image/svg+xml', size: 10 }).status, 415);
  assert.equal(checkUpload('cover', { type: 'image/jpeg', size: 50 * 1024 * 1024 }).status, 413);
  assert.equal(checkUpload('material', { type: 'application/pdf', size: 0 }).status, 400);
  assert.equal(checkUpload('video', { type: 'video/mp4', size: 10 }), null);
  assert.equal(checkUpload('video', { type: 'application/x-msdownload', size: 10 }).status, 415);
});

test('0.7 la URL prefirmada de R2 firma el tamaño del video', async () => {
  Object.assign(process.env, {
    R2_ACCOUNT_ID: 'test',
    R2_ACCESS_KEY_ID: 'test',
    R2_SECRET_ACCESS_KEY: 'test',
    R2_BUCKET_NAME: 'test',
  });
  const url = new URL(await r2.getUploadUrl('lessons/x/video-1', 'video/mp4', { contentLength: 1234 }));
  assert.match(url.searchParams.get('X-Amz-SignedHeaders'), /content-length/);
});

test('0.8 el PDF del certificado se genera para su dueño (y aguanta emojis)', async () => {
  const course = await makeCourse({ lessons: 1, title: 'Curso 🚀 Ñandú' });
  const [lessonId] = lessonIds(course);
  const { certificateId } = await completeLesson(lessonId, student.id, 'STUDENT');

  const pdf = await getCertificatePdf(certificateId, student.id);
  assert.equal(Buffer.from(pdf.bytes.slice(0, 4)).toString(), '%PDF');
  assert.equal(await getCertificatePdf(certificateId, otherStudent.id), null);

  const stored = await prisma.certificate.findUnique({ where: { id: certificateId } });
  assert.equal(stored.pdfKey, null, 'no se sube nada al storage');
});
