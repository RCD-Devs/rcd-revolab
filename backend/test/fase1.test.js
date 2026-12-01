// Reglas de la Fase 1: inscripcion explicita, completitud por tipo de
// leccion, regla de certificado, autoria de quizzes y publicacion.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import prisma from '../src/config/db.js';
import { ensureCourseAccess, enrollInCourse, dropEnrollment } from '../src/services/enrollment.js';
import { completeLesson, updateLessonPosition } from '../src/services/lessons.js';
import { submitLessonQuiz, submitCourseExam } from '../src/services/quiz.js';
import {
  parseQuizPayload,
  saveLessonQuiz,
  saveCourseExam,
  deleteCourseExam,
  publishCourse,
  renameModule,
} from '../src/services/instructor-courses.js';
import { getCourseDetail } from '../src/services/courses.js';
import { getProfileCourses } from '../src/services/profile.js';
import { createFixtures, lessonIds, correctAnswers } from './fixtures.js';

const fx = createFixtures('f1');
let owner;
let stranger;
let student;

before(async () => {
  owner = await fx.makeUser('INSTRUCTOR', 'owner');
  stranger = await fx.makeUser('INSTRUCTOR', 'stranger');
  student = await fx.makeUser('STUDENT', 'student');
});

after(() => fx.cleanup());

const quizPayload = (correctIndex = 0) => ({
  title: 'Quiz',
  passThreshold: 80,
  questions: [
    {
      text: '¿Capital de Chile?',
      options: [
        { label: 'Santiago', isCorrect: correctIndex === 0 },
        { label: 'Lima', isCorrect: correctIndex === 1 },
      ],
    },
  ],
});

test('inscripcion explicita: sin inscribirse no hay acceso; cancelar lo corta; volver conserva el avance', async () => {
  const course = await fx.makeCourse({ owner, lessons: 2 });
  const access = () => ensureCourseAccess({ userId: student.id, role: 'STUDENT', course });

  assert.equal((await access()).reason, 'NOT_ENROLLED');
  assert.deepEqual(await enrollInCourse(student.id, 'STUDENT', course.slug), { enrolled: true });
  assert.equal((await access()).allowed, true);

  await completeLesson(lessonIds(course)[0], student.id, 'STUDENT');
  await dropEnrollment(student.id, course.slug);
  assert.equal((await access()).reason, 'NOT_ENROLLED', 'cancelar corta el acceso');

  await enrollInCourse(student.id, 'STUDENT', course.slug);
  const [progress] = await getProfileCourses(student.id, 'in-progress').then((list) =>
    list.filter((item) => item.id === course.slug),
  );
  assert.equal(progress.progress, 50, 'el avance previo se conserva');
  assert.equal(progress.nextLessonPath, 'modulo-1/leccion-2');
});

test('no se puede inscribir a un borrador ajeno', async () => {
  const draft = await fx.makeCourse({ owner, status: 'DRAFT' });
  assert.equal(await enrollInCourse(student.id, 'STUDENT', draft.slug), null);
});

test('video: se completa recien con el 80% visto', async () => {
  const course = await fx.makeCourse({ owner, lessons: 1, lessonType: 'VIDEO', enroll: [student] });
  const [lessonId] = lessonIds(course);
  await prisma.lesson.update({ where: { id: lessonId }, data: { videoKey: 'lessons/x/v', durationSeconds: 100 } });

  await updateLessonPosition(lessonId, student.id, 50, 'STUDENT');
  assert.equal((await completeLesson(lessonId, student.id, 'STUDENT')).accessDenied, true);

  await updateLessonPosition(lessonId, student.id, 85, 'STUDENT');
  assert.equal((await completeLesson(lessonId, student.id, 'STUDENT')).completed, true);
});

test('quiz de leccion: no se marca a mano; se completa al aprobarlo', async () => {
  const course = await fx.makeCourse({ owner, lessons: 1, lessonType: 'QUIZ', enroll: [student] });
  const [lessonId] = lessonIds(course);
  await saveLessonQuiz(lessonId, owner.id, quizPayload());

  assert.equal((await completeLesson(lessonId, student.id, 'STUDENT')).accessDenied, true);

  const quiz = await prisma.quiz.findUnique({
    where: { lessonId },
    include: { questions: { include: { options: true } } },
  });
  const [question] = quiz.questions;
  const wrong = question.options.find((option) => !option.isCorrect);
  const right = question.options.find((option) => option.isCorrect);

  const failed = await submitLessonQuiz(lessonId, student.id, { [question.id]: wrong.id }, 'STUDENT');
  assert.equal(failed.passed, false);
  const passed = await submitLessonQuiz(lessonId, student.id, { [question.id]: right.id }, 'STUDENT');
  assert.equal(passed.passed, true);
  assert.ok(passed.certificateId, 'era la unica leccion y el curso no tiene examen: certifica');
});

test('certificado: 100% de lecciones + examen >= umbral; reprobar no certifica', async () => {
  const course = await fx.makeCourse({ owner, lessons: 1, withExam: true, enroll: [student] });
  await completeLesson(lessonIds(course)[0], student.id, 'STUDENT');

  const failed = await submitCourseExam(course.slug, student.id, {}, 'STUDENT');
  assert.equal(failed.passed, false);
  assert.equal(failed.certificateId, null);

  const passed = await submitCourseExam(course.slug, student.id, correctAnswers(course), 'STUDENT');
  assert.ok(passed.certificateId);
});

test('autoria: validaciones del quiz', () => {
  assert.ok(parseQuizPayload(quizPayload()).data);
  assert.match(parseQuizPayload({ ...quizPayload(), questions: [] }).error, /preguntas/);
  const twoCorrect = quizPayload();
  twoCorrect.questions[0].options[1].isCorrect = true;
  assert.match(parseQuizPayload(twoCorrect).error, /exactamente una/);
  const oneOption = quizPayload();
  oneOption.questions[0].options.pop();
  assert.match(parseQuizPayload(oneOption).error, /entre 2 y 4/);
  assert.match(parseQuizPayload({ ...quizPayload(), passThreshold: 0 }).error, /entre 1 y 100/);
});

test('autoria: solo el dueño edita; guardar reemplaza; examen con intentos no se borra', async () => {
  const course = await fx.makeCourse({ owner, lessons: 1, enroll: [student] });
  const [lessonId] = lessonIds(course);

  assert.equal(await saveLessonQuiz(lessonId, stranger.id, quizPayload()), null);
  await saveLessonQuiz(lessonId, owner.id, quizPayload());
  const second = await saveLessonQuiz(lessonId, owner.id, quizPayload(1));
  assert.equal(second.quiz.questions.length, 1, 'reemplaza en vez de acumular');
  assert.equal(second.quiz.questions[0].options[1].isCorrect, true);

  await saveCourseExam(course.slug, owner.id, quizPayload());
  await completeLesson(lessonId, student.id, 'STUDENT');
  await submitCourseExam(course.slug, student.id, {}, 'STUDENT');
  assert.match((await deleteCourseExam(course.slug, owner.id)).error, /intentos/);
});

test('publicar: lista lo que falta; renombrar modulo queda acotado al curso', async () => {
  const course = await fx.makeCourse({ owner, status: 'DRAFT', lessons: 1, lessonType: 'QUIZ' });
  const blocked = await publishCourse(course.slug, owner.id);
  assert.ok(blocked.errors.some((message) => message.includes('portada')));
  assert.ok(blocked.errors.some((message) => message.includes('no tiene preguntas')));

  assert.equal(await renameModule(course.slug, course.modules[0].id, stranger.id, 'X'), null);
  const renamed = await renameModule(course.slug, course.modules[0].id, owner.id, 'Fundamentos');
  assert.equal(renamed.title, 'Fundamentos');
});

test('ficha del curso: borrador solo para el dueño; estado del alumno', async () => {
  const draft = await fx.makeCourse({ owner, status: 'DRAFT' });
  assert.equal(await getCourseDetail(draft.slug, { id: student.id, role: 'STUDENT' }), null);
  const preview = await getCourseDetail(draft.slug, { id: owner.id, role: 'INSTRUCTOR' });
  assert.equal(preview.isPreview, true);

  const course = await fx.makeCourse({ owner, lessons: 2, enroll: [student] });
  await completeLesson(lessonIds(course)[0], student.id, 'STUDENT');
  const detail = await getCourseDetail(course.slug, { id: student.id, role: 'STUDENT' });
  assert.equal(detail.viewer.isEnrolled, true);
  assert.equal(detail.viewer.progress, 50);
  assert.equal(detail.viewer.nextLessonPath, 'modulo-1/leccion-2');
});
