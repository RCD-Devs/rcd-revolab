import prisma from '../config/db.js';

const authorSelect = { select: { id: true, nombre: true, avatarUrl: true, role: true } };

// Preguntas de la leccion con sus respuestas (un nivel), las mas nuevas primero.
export function findQuestionsByLesson(lessonId) {
  return prisma.comment.findMany({
    where: { lessonId, parentId: null },
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      user: authorSelect,
      replies: { orderBy: { createdAt: 'asc' }, include: { user: authorSelect } },
    },
  });
}

export function findQuestionById(id) {
  return prisma.comment.findUnique({
    where: { id },
    select: { id: true, lessonId: true, parentId: true, userId: true, courseId: true },
  });
}

export function createLessonComment({ courseId, lessonId, parentId = null, userId, body }) {
  return prisma.comment.create({
    data: { courseId, lessonId, parentId, userId, body },
    include: { user: authorSelect },
  });
}

export function deleteComment(id) {
  return prisma.comment.delete({ where: { id } });
}
