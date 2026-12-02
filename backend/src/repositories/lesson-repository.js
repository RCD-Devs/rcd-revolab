import prisma from '../config/db.js';

export function findLessonById(lessonId) {
  return prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      module: {
        include: {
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
  });
}

export function findLessonProgress(userId, lessonId) {
  return prisma.lessonProgress.findUnique({
    where: { userId_lessonId: { userId, lessonId } },
  });
}

export function upsertLessonProgress(userId, lessonId, data) {
  return prisma.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    update: data,
    create: { userId, lessonId, ...data },
  });
}

export function countCourseLessons(courseId) {
  return prisma.lesson.count({ where: { module: { courseId } } });
}

export function countCompletedLessonsForUser(userId, courseId) {
  return prisma.lessonProgress.count({
    where: { userId, completed: true, lesson: { module: { courseId } } },
  });
}

export async function findCourseFinalExamId(courseId) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { finalExam: { select: { id: true } } },
  });
  return course?.finalExam?.id ?? null;
}

// Filtra por el slug publico del curso (no el id interno) porque asi es
// como el frontend identifica cursos en cualquier URL.
export function dropEnrollmentByCourseSlug(userId, courseSlug) {
  return prisma.enrollment.updateMany({
    where: { userId, course: { slug: courseSlug }, status: { not: 'COMPLETED' } },
    data: { status: 'DROPPED' },
  });
}

export function upsertEnrollment(userId, courseId, data) {
  return prisma.enrollment.upsert({
    where: { userId_courseId: { userId, courseId } },
    update: data,
    create: { userId, courseId, ...data },
  });
}

export function findEnrollment(userId, courseId) {
  return prisma.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } });
}

// Inscribe (boton "Inscribirme"). Si ya existe no lo toca salvo que este
// DROPPED (el usuario lo habia cancelado y volvio): ahi lo reactiva a
// IN_PROGRESS conservando el historial de LessonProgress, que no se borra al
// cancelar. No usa upsert con update vacio porque Prisma igual tira P2002.
export async function ensureEnrollment(userId, courseId) {
  try {
    return await prisma.enrollment.create({
      data: { userId, courseId, status: 'IN_PROGRESS' },
    });
  } catch (error) {
    if (error.code === 'P2002') {
      const existing = await prisma.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId } },
      });
      if (existing?.status === 'DROPPED') {
        return prisma.enrollment.update({
          where: { userId_courseId: { userId, courseId } },
          data: { status: 'IN_PROGRESS' },
        });
      }
      return existing;
    }
    throw error;
  }
}

export function findCourseStructureBySlug(slug) {
  return prisma.course.findFirst({
    where: { slug },
    include: {
      modules: {
        orderBy: { order: 'asc' },
        include: {
          lessons: {
            orderBy: { order: 'asc' },
            include: {
              quiz: {
                select: {
                  id: true,
                  title: true,
                  description: true,
                  _count: { select: { questions: true } },
                },
              },
              materials: { orderBy: { createdAt: 'asc' } },
            },
          },
        },
      },
      finalExam: { select: { id: true, title: true } },
    },
  });
}

export function findLessonProgressForCourse(userId, courseId) {
  return prisma.lessonProgress.findMany({
    where: { userId, lesson: { module: { courseId } } },
    select: { lessonId: true, completed: true },
  });
}

// Lecciones totales y completadas por curso, para un usuario. El progreso no
// se guarda (spec §6): se calcula con esto al leer.
export async function findProgressByCourse(userId, courseIds) {
  const [lessons, done] = await Promise.all([
    prisma.lesson.findMany({
      where: { module: { courseId: { in: courseIds } } },
      select: { id: true, module: { select: { courseId: true } } },
    }),
    prisma.lessonProgress.findMany({
      where: { userId, completed: true, lesson: { module: { courseId: { in: courseIds } } } },
      select: { lessonId: true },
    }),
  ]);
  const doneIds = new Set(done.map((row) => row.lessonId));
  const byCourse = new Map(courseIds.map((id) => [id, { total: 0, completed: 0 }]));
  for (const lesson of lessons) {
    const entry = byCourse.get(lesson.module.courseId);
    entry.total += 1;
    if (doneIds.has(lesson.id)) entry.completed += 1;
  }
  return byCourse;
}

// Lecciones completadas por usuario en un curso (vista de estudiantes).
export async function findCompletedCountsByUser(courseId, userIds) {
  const rows = await prisma.lessonProgress.groupBy({
    by: ['userId'],
    where: { userId: { in: userIds }, completed: true, lesson: { module: { courseId } } },
    _count: { _all: true },
  });
  return new Map(rows.map((row) => [row.userId, row._count._all]));
}
