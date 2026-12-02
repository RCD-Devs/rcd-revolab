import * as lessonRepository from '../repositories/lesson-repository.js';
import * as questionRepository from '../repositories/lesson-question-repository.js';
import { ensureCourseAccess } from './enrollment.js';
import { notify } from './notifications.js';

const MAX_BODY = 2000;

// Q&A por leccion: pregunta quien tiene acceso al curso (inscrito, o el
// instructor dueño / un admin); cualquiera de ellos responde. Las respuestas
// del instructor del curso o de un admin se marcan como "del equipo docente".

async function resolveLessonAccess(lessonId, viewer) {
  const lesson = await lessonRepository.findLessonById(lessonId);
  if (!lesson) return null;
  const course = lesson.module.course;
  const access = await ensureCourseAccess({ userId: viewer.id, role: viewer.role, course });
  return { lesson, course, access };
}

function mapEntry(entry, course, viewer) {
  const isStaff = entry.user.role === 'ADMIN' || entry.user.id === course.instructorId;
  return {
    id: entry.id,
    body: entry.body,
    createdAt: entry.createdAt,
    authorName: entry.user.nombre,
    authorAvatar: entry.user.avatarUrl,
    isStaff,
    canDelete: entry.user.id === viewer.id || viewer.role === 'ADMIN' || viewer.id === course.instructorId,
  };
}

function cleanBody(body) {
  const text = typeof body === 'string' ? body.trim() : '';
  if (!text) return { error: 'Escribe tu mensaje.' };
  if (text.length > MAX_BODY) return { error: `El mensaje admite hasta ${MAX_BODY} caracteres.` };
  return { text };
}

export async function listLessonQuestions(lessonId, viewer) {
  const resolved = await resolveLessonAccess(lessonId, viewer);
  if (!resolved) return null;
  if (!resolved.access.allowed) return { accessDenied: true, message: resolved.access.message };

  const questions = await questionRepository.findQuestionsByLesson(lessonId);
  return {
    questions: questions.map((question) => ({
      ...mapEntry(question, resolved.course, viewer),
      replies: question.replies.map((reply) => mapEntry(reply, resolved.course, viewer)),
    })),
  };
}

export async function askLessonQuestion(lessonId, viewer, body) {
  const resolved = await resolveLessonAccess(lessonId, viewer);
  if (!resolved) return null;
  if (!resolved.access.allowed) return { accessDenied: true, message: resolved.access.message };
  const { text, error } = cleanBody(body);
  if (error) return { error };

  const { lesson, course } = resolved;
  const question = await questionRepository.createLessonComment({
    courseId: course.id,
    lessonId,
    userId: viewer.id,
    body: text,
  });
  if (course.instructorId !== viewer.id) {
    await notify(course.instructorId, {
      title: 'Nueva pregunta en tu curso',
      description: `${question.user.nombre} en "${lesson.title}": ${text.slice(0, 120)}`,
      type: 'comment',
      link: `/cursos/${course.slug}/${lesson.module.slug}/${lesson.slug}`,
    });
  }
  return { question: { ...mapEntry(question, course, viewer), replies: [] } };
}

export async function replyToLessonQuestion(questionId, viewer, body) {
  const question = await questionRepository.findQuestionById(questionId);
  if (!question || !question.lessonId || question.parentId) return null;

  const resolved = await resolveLessonAccess(question.lessonId, viewer);
  if (!resolved) return null;
  if (!resolved.access.allowed) return { accessDenied: true, message: resolved.access.message };
  const { text, error } = cleanBody(body);
  if (error) return { error };

  const { lesson, course } = resolved;
  const reply = await questionRepository.createLessonComment({
    courseId: course.id,
    lessonId: question.lessonId,
    parentId: question.id,
    userId: viewer.id,
    body: text,
  });
  if (question.userId !== viewer.id) {
    await notify(question.userId, {
      title: 'Respondieron tu pregunta',
      description: `${reply.user.nombre} en "${lesson.title}": ${text.slice(0, 120)}`,
      type: 'comment',
      link: `/cursos/${course.slug}/${lesson.module.slug}/${lesson.slug}`,
    });
  }
  return { reply: mapEntry(reply, course, viewer) };
}

// Borra su autor, el instructor del curso o un admin (con sus respuestas).
export async function deleteLessonComment(commentId, viewer) {
  const comment = await questionRepository.findQuestionById(commentId);
  if (!comment || !comment.lessonId) return null;

  const resolved = await resolveLessonAccess(comment.lessonId, viewer);
  if (!resolved) return null;
  const canDelete =
    comment.userId === viewer.id ||
    viewer.role === 'ADMIN' ||
    viewer.id === resolved.course.instructorId;
  if (!canDelete) return { accessDenied: true, message: 'No puedes eliminar este mensaje.' };

  await questionRepository.deleteComment(commentId);
  return { deleted: true };
}
