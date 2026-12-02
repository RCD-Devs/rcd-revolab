import prisma from '../config/db.js';

const withQuestionsAndOptions = {
  questions: {
    orderBy: { order: 'asc' },
    include: { options: { orderBy: { order: 'asc' } } },
  },
};

export function findLessonQuiz(lessonId) {
  return prisma.quiz.findUnique({
    where: { lessonId },
    include: {
      ...withQuestionsAndOptions,
      lesson: {
        select: {
          id: true,
          type: true,
          module: {
            select: {
              course: {
                select: {
                  id: true,
                  slug: true,
                  title: true,
                  instructorId: true,
                  requiredRank: { select: { order: true, title: true } },
                  status: true,
                  instructor: { select: { nombre: true } },
                },
              },
            },
          },
        },
      },
    },
  });
}

export function findCourseExam(courseId) {
  return prisma.quiz.findUnique({
    where: { courseId },
    include: withQuestionsAndOptions,
  });
}

export function createQuizAttempt({ userId, quizId, answers, score, passed }) {
  return prisma.quizAttempt.create({
    data: { userId, quizId, answers, score, passed },
  });
}

export async function hasPassedAttempt(userId, quizId) {
  const attempt = await prisma.quizAttempt.findFirst({
    where: { userId, quizId, passed: true },
    select: { id: true },
  });
  return Boolean(attempt);
}

// Todos los intentos de un grupo de usuarios en un quiz, mas recientes
// primero. El caller se queda con el primero por userId (el mas reciente).
export function findAttemptsForQuiz(quizId, userIds) {
  return prisma.quizAttempt.findMany({
    where: { quizId, userId: { in: userIds } },
    orderBy: { createdAt: 'desc' },
    select: { userId: true, score: true, passed: true, createdAt: true },
  });
}

// --- Autoria (instructor/admin) ---

// where: { lessonId } (quiz de leccion) o { courseId } (examen final).
export function findQuizForEdit(where) {
  return prisma.quiz.findUnique({ where, include: withQuestionsAndOptions });
}

// Reemplaza el quiz completo (metadatos + preguntas + opciones). Los intentos
// previos se conservan: guardan puntaje y aprobado, no dependen de las
// preguntas actuales.
export function saveQuiz({ where, kind, title, description, passThreshold, questions }) {
  return prisma.$transaction(
    async (tx) => {
      const quiz = await tx.quiz.upsert({
        where,
        update: { title, description, passThreshold },
        create: { ...where, kind, title, description, passThreshold },
      });
      await tx.question.deleteMany({ where: { quizId: quiz.id } });
      for (const [index, question] of questions.entries()) {
        await tx.question.create({
          data: {
            quizId: quiz.id,
            text: question.text,
            order: index,
            options: {
              create: question.options.map((option, optionIndex) => ({
                label: option.label,
                isCorrect: option.isCorrect,
                order: optionIndex,
              })),
            },
          },
        });
      }
      return quiz;
    },
    { timeout: 20000 },
  );
}

export function countAttempts(quizId) {
  return prisma.quizAttempt.count({ where: { quizId } });
}

export function deleteQuiz(quizId) {
  return prisma.quiz.delete({ where: { id: quizId } });
}
