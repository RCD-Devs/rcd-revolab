// Fase 2: revision y archivo de cursos, oculto, rangos, certificados
// revocables, notificaciones por persona, Q&A, valoraciones, rutas y catalogo.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import prisma from '../src/config/db.js';
import { createFixtures, lessonIds, correctAnswers } from './fixtures.js';
import {
  publishCourse,
  reviewCourse,
  unpublishCourse,
  setCourseArchived,
} from '../src/services/instructor-courses.js';
import { ensureCourseAccess, enrollInCourse } from '../src/services/enrollment.js';
import { getCourseDetail, listCourses, searchCourses, getRecommendedCourses } from '../src/services/courses.js';
import { completeLesson } from '../src/services/lessons.js';
import { submitCourseExam } from '../src/services/quiz.js';
import { rankForCount } from '../src/services/ranks.js';
import {
  getCertificatePdf,
  getCertificateVerification,
  revokeCertificate,
  issueCertificate,
} from '../src/services/certificates.js';
import { getNotifications, markAsRead, markAllAsRead } from '../src/services/notifications.js';
import {
  askLessonQuestion,
  replyToLessonQuestion,
  listLessonQuestions,
  deleteLessonComment,
} from '../src/services/lesson-questions.js';
import { getCourseComments } from '../src/services/comments.js';
import { rateCourse } from '../src/services/ratings.js';
import {
  saveLearningPath,
  getLearningPath,
  listLearningPaths,
  deleteLearningPath,
} from '../src/services/learning-paths.js';
import { createCatalogItem, deleteCatalogItem } from '../src/services/categories.js';

const fx = createFixtures('f2');
let admin, inst, otherInst, student, outsider;
const created = { categories: [], departments: [] };

const asViewer = (user) => ({ id: user.id, role: user.role });
const notificationsOf = async (user) => getNotifications(user.id);

// Curso listo para publicar (portada, categoria y lecciones con texto).
async function publishableCourse(owner, extra = {}) {
  const course = await fx.makeCourse({ owner, status: 'DRAFT', ...extra });
  const category = await prisma.category.findFirst();
  await prisma.course.update({
    where: { id: course.id },
    data: { coverImageUrl: '/x.webp', categoryId: category.id },
  });
  return course;
}

async function completeCourse(user, course) {
  for (const lessonId of lessonIds(course)) await completeLesson(lessonId, user.id, user.role);
  if (course.finalExam) await submitCourseExam(course.slug, user.id, correctAnswers(course), user.role);
}

before(async () => {
  admin = await fx.makeUser('ADMIN', 'admin');
  inst = await fx.makeUser('INSTRUCTOR', 'inst');
  otherInst = await fx.makeUser('INSTRUCTOR', 'otro');
  student = await fx.makeUser('STUDENT', 'alumna');
  outsider = await fx.makeUser('STUDENT', 'externo');
});

after(async () => {
  await prisma.category.deleteMany({ where: { id: { in: created.categories } } });
  await prisma.department.deleteMany({ where: { id: { in: created.departments } } });
  await fx.cleanup();
});

test('revision: instructor envia, admin rechaza con motivo y luego aprueba', async () => {
  const course = await publishableCourse(inst);

  const sent = await publishCourse(course.slug, inst.id, false);
  assert.equal(sent.status, 'REVIEW');
  assert.ok((await notificationsOf(admin)).some((n) => n.type === 'review' && n.description.includes(course.title)));

  assert.ok((await reviewCourse(course.slug, admin.id, { decision: 'reject' })).error, 'rechazo sin motivo');
  const rejected = await reviewCourse(course.slug, admin.id, { decision: 'reject', note: 'Falta el video 2' });
  assert.equal(rejected.status, 'DRAFT');
  const instNotes = await notificationsOf(inst);
  assert.ok(instNotes.some((n) => n.title === 'Curso devuelto a borrador' && n.description.includes('Falta el video 2')));
  assert.equal((await prisma.course.findUnique({ where: { id: course.id } })).reviewNote, 'Falta el video 2');

  await publishCourse(course.slug, inst.id, false);
  const approved = await reviewCourse(course.slug, admin.id, { decision: 'approve' });
  assert.equal(approved.status, 'PUBLISHED');
  assert.ok((await notificationsOf(inst)).some((n) => n.title === 'Curso aprobado'));
  const announced = (await notificationsOf(student)).filter((n) => n.title === 'Nuevo curso disponible' && n.description === course.title);
  assert.equal(announced.length, 1, 'se anuncia a todo el equipo');

  // Despublicar y volver a publicar no lo re-anuncia como nuevo.
  await unpublishCourse(course.slug, inst.id, false);
  await publishCourse(course.slug, admin.id, true);
  const again = (await notificationsOf(student)).filter((n) => n.description === course.title);
  assert.equal(again.length, 1);
});

test('archivado: fuera del catalogo, nadie nuevo entra, los inscritos conservan acceso', async () => {
  const course = await fx.makeCourse({ owner: inst, enroll: [student] });
  const archived = await setCourseArchived(course.slug, inst.id, true, false);
  assert.equal(archived.status, 'ARCHIVED');

  const access = await ensureCourseAccess({ userId: student.id, role: 'STUDENT', course: { ...course, status: 'ARCHIVED', requiredRank: null } });
  assert.equal(access.allowed, true);
  assert.equal(await enrollInCourse(outsider.id, 'STUDENT', course.slug), null);
  assert.ok(await getCourseDetail(course.slug, asViewer(student)));
  assert.equal(await getCourseDetail(course.slug, asViewer(outsider)), null);
  assert.ok(!(await listCourses()).some((c) => c.id === course.slug));

  assert.equal((await setCourseArchived(course.slug, otherInst.id, false, false)), null, 'otro instructor no');
  assert.equal((await setCourseArchived(course.slug, inst.id, false, false)).status, 'PUBLISHED');
});

test('oculto: no aparece en catalogo ni busqueda, pero se entra con el enlace', async () => {
  const course = await fx.makeCourse({ owner: inst, title: `Oculto ${fx.tag}` });
  await prisma.course.update({ where: { id: course.id }, data: { visibility: 'HIDDEN', publishedAt: new Date() } });

  assert.ok(!(await listCourses()).some((c) => c.id === course.slug));
  assert.equal((await searchCourses(`Oculto ${fx.tag}`)).length, 0);
  assert.ok(await getCourseDetail(course.slug, asViewer(outsider)));
});

test('rangos: suben al completar cursos y habilitan cursos exclusivos', async () => {
  const ranks = await prisma.rank.findMany({ orderBy: { order: 'asc' } });
  assert.equal(rankForCount(ranks, 0).key, 'cadete');
  assert.equal(rankForCount(ranks, 3).key, 'especialista');

  const learner = await fx.makeUser('STUDENT', 'escaladora');
  const specialist = ranks.find((rank) => rank.key === 'especialista');
  const exclusive = await fx.makeCourse({ owner: inst });
  await prisma.course.update({ where: { id: exclusive.id }, data: { requiredRankId: specialist.id } });

  const denied = await enrollInCourse(learner.id, 'STUDENT', exclusive.slug);
  assert.match(denied.error, /exclusivo para el rango Especialista/);

  for (let i = 0; i < 3; i += 1) {
    const course = await fx.makeCourse({ owner: inst, lessons: 1, enroll: [learner] });
    await completeCourse(learner, course);
  }
  const user = await prisma.user.findUnique({ where: { id: learner.id }, include: { rank: true } });
  assert.equal(user.rank.key, 'especialista');
  assert.ok((await notificationsOf(learner)).some((n) => n.type === 'rank'));
  assert.deepEqual(await enrollInCourse(learner.id, 'STUDENT', exclusive.slug), { enrolled: true });
});

test('certificado revocado: sin PDF, verificacion publica "no valido" y no se re-emite', async () => {
  const course = await fx.makeCourse({ owner: inst, lessons: 1, enroll: [student], withExam: true });
  await completeCourse(student, course);
  const certificate = await prisma.certificate.findUnique({ where: { userId_courseId: { userId: student.id, courseId: course.id } } });
  assert.ok(certificate);
  assert.ok((await notificationsOf(student)).some((n) => n.title === 'Certificado emitido'));
  assert.equal((await getCertificateVerification(certificate.id)).valid, true);

  assert.ok((await revokeCertificate(certificate.id, '')).error);
  await revokeCertificate(certificate.id, 'Copia en el examen');
  assert.equal(await getCertificatePdf(certificate.id, student.id), null);
  const verification = await getCertificateVerification(certificate.id);
  assert.equal(verification.valid, false);
  assert.equal(verification.recipientName, student.nombre);
  assert.equal(await issueCertificate({ userId: student.id, course }), null);
});

test('notificaciones: "leida" es por persona', async () => {
  const [first] = await notificationsOf(student);
  assert.ok(first);
  assert.equal(await markAsRead(first.id, outsider.id), null, 'no se marca la de otra persona');
  assert.equal((await markAsRead(first.id, student.id)).isRead, true);
  await markAllAsRead(student.id);
  assert.ok((await notificationsOf(student)).every((n) => n.isRead));
});

test('Q&A por leccion: pregunta el inscrito, responde el instructor, avisos a ambos', async () => {
  const course = await fx.makeCourse({ owner: inst, enroll: [student] });
  const [lessonId] = lessonIds(course);

  assert.equal((await askLessonQuestion(lessonId, asViewer(outsider), '¿Hola?')).accessDenied, true);
  assert.ok((await askLessonQuestion(lessonId, asViewer(student), '   ')).error);

  const { question } = await askLessonQuestion(lessonId, asViewer(student), '¿Qué es un funnel?');
  assert.equal(question.isStaff, false);
  assert.ok((await notificationsOf(inst)).some((n) => n.title === 'Nueva pregunta en tu curso'));

  const { reply } = await replyToLessonQuestion(question.id, asViewer(inst), 'Un embudo de conversión.');
  assert.equal(reply.isStaff, true);
  assert.ok((await notificationsOf(student)).some((n) => n.title === 'Respondieron tu pregunta'));

  const listed = await listLessonQuestions(lessonId, asViewer(student));
  assert.equal(listed.questions[0].replies[0].body, 'Un embudo de conversión.');
  assert.equal((await getCourseComments(course.slug)).length, 0, 'el Q&A no se mezcla con los comentarios del curso');

  assert.equal((await deleteLessonComment(question.id, asViewer(outsider))).accessDenied, true);
  assert.deepEqual(await deleteLessonComment(question.id, asViewer(inst)), { deleted: true });
  assert.equal((await listLessonQuestions(lessonId, asViewer(student))).questions.length, 0);
});

test('valoraciones: solo inscritos, 1 a 5, una por persona', async () => {
  const course = await fx.makeCourse({ owner: inst, enroll: [student] });
  assert.equal((await rateCourse(outsider.id, course.slug, { stars: 5 })).status, 403);
  assert.ok((await rateCourse(student.id, course.slug, { stars: 6 })).error);

  await rateCourse(student.id, course.slug, { stars: 3 });
  const result = await rateCourse(student.id, course.slug, { stars: 5, comment: 'Muy claro' });
  assert.deepEqual(result.summary, { average: 5, count: 1 });
  const detail = await getCourseDetail(course.slug, asViewer(student));
  assert.equal(detail.rating.average, 5);
  assert.equal(detail.myRating.stars, 5);
  assert.equal(detail.reviews[0].comment, 'Muy claro');
});

test('rutas: solo cursos publicados, publicar exige 2, progreso y permisos', async () => {
  const draft = await fx.makeCourse({ owner: inst, status: 'DRAFT' });
  const c1 = await fx.makeCourse({ owner: inst, lessons: 1, enroll: [student] });
  const c2 = await fx.makeCourse({ owner: otherInst, lessons: 1 });

  const instructor = asViewer(inst);
  assert.ok((await saveLearningPath(instructor, null, { title: 'Ruta', courseIds: [draft.slug] })).error);
  assert.ok((await saveLearningPath(instructor, null, { title: 'Ruta', courseIds: [c1.slug], isPublished: true })).error);

  const { path } = await saveLearningPath(instructor, null, { title: `Ruta ${fx.tag}`, courseIds: [c1.slug, c2.slug] });
  fx.ids.paths.push(path.id);
  assert.equal(await getLearningPath(path.slug, asViewer(student)), null, 'sin publicar no se ve');
  assert.ok(await getLearningPath(path.slug, instructor), 'su autor la previsualiza');

  assert.equal(await saveLearningPath(asViewer(otherInst), path.id, { title: 'X', courseIds: [] }), null);
  await saveLearningPath(instructor, path.id, { title: `Ruta ${fx.tag}`, courseIds: [c1.slug, c2.slug], isPublished: true });

  await completeCourse(student, c1);
  const detail = await getLearningPath(path.slug, asViewer(student));
  assert.equal(detail.progress, 50);
  assert.equal(detail.courses[0].status, 'COMPLETED');
  assert.equal(detail.nextCourseId, c2.slug);
  assert.ok((await listLearningPaths(student.id)).some((item) => item.id === path.slug));

  assert.equal(await deleteLearningPath(asViewer(otherInst), path.id), null);
  assert.deepEqual(await deleteLearningPath(asViewer(admin), path.id), { deleted: true });
});

test('catalogo: crear, duplicado y borrar en uso', async () => {
  const { item } = await createCatalogItem('categories', { label: `Cat ${fx.tag}` });
  created.categories.push(item.id);
  assert.equal((await createCatalogItem('categories', { label: `Cat ${fx.tag}` })).status, 409);

  const { item: dept } = await createCatalogItem('departments', { label: `Area ${fx.tag}` });
  created.departments.push(dept.id);
  const course = await fx.makeCourse({ owner: inst });
  await prisma.course.update({ where: { id: course.id }, data: { departmentId: dept.id } });
  assert.equal((await deleteCatalogItem('departments', dept.id)).status, 409);
  assert.equal(await createCatalogItem('otra-cosa', { label: 'x' }), null);
});

test('recomendados: primero los del area de la persona que aun no toma', async () => {
  const { item: dept } = await createCatalogItem('departments', { label: `Reco ${fx.tag}` });
  created.departments.push(dept.id);
  const reader = await fx.makeUser('STUDENT', 'lectora');
  await prisma.user.update({ where: { id: reader.id }, data: { departmentId: dept.id } });

  const fromArea = await fx.makeCourse({ owner: inst });
  const taken = await fx.makeCourse({ owner: inst, enroll: [reader] });
  await prisma.course.updateMany({
    where: { id: { in: [fromArea.id, taken.id] } },
    data: { departmentId: dept.id, publishedAt: new Date(2000, 0, 1) },
  });

  const recommended = await getRecommendedCourses(reader.id);
  assert.equal(recommended[0].id, fromArea.slug);
  assert.ok(!recommended.some((course) => course.id === taken.slug));
});
