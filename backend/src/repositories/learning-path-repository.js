import prisma from '../config/db.js';

const pathCoursesInclude = {
  courses: {
    orderBy: { order: 'asc' },
    include: {
      course: {
        select: {
          id: true,
          slug: true,
          title: true,
          description: true,
          coverImageUrl: true,
          status: true,
          visibility: true,
          level: true,
        },
      },
    },
  },
  createdBy: { select: { nombre: true } },
};

export function findPublishedPaths() {
  return prisma.learningPath.findMany({
    where: { isPublished: true },
    orderBy: { updatedAt: 'desc' },
    include: pathCoursesInclude,
  });
}

export function findPathBySlug(slug) {
  return prisma.learningPath.findUnique({ where: { slug }, include: pathCoursesInclude });
}

export function findPathsForManager({ userId, isAdmin }) {
  return prisma.learningPath.findMany({
    where: isAdmin ? {} : { createdById: userId },
    orderBy: { updatedAt: 'desc' },
    include: pathCoursesInclude,
  });
}

export function slugExists(slug) {
  return prisma.learningPath.findUnique({ where: { slug }, select: { id: true } });
}

// Solo cursos publicados y publicos pueden ir en una ruta.
export function findPublishableCoursesBySlugs(slugs) {
  return prisma.course.findMany({
    where: { slug: { in: slugs }, status: 'PUBLISHED', visibility: 'PUBLIC' },
    select: { id: true, slug: true },
  });
}

export function findUserEnrollments(userId, courseIds) {
  return prisma.enrollment.findMany({
    where: { userId, courseId: { in: courseIds } },
    select: { courseId: true, status: true },
  });
}

// Guarda datos y reemplaza la secuencia completa de cursos.
export function savePath({ id, slug, title, description, isPublished, createdById, courseIds }) {
  return prisma.$transaction(async (tx) => {
    const path = id
      ? await tx.learningPath.update({ where: { id }, data: { title, description, isPublished } })
      : await tx.learningPath.create({
          data: { slug, title, description, isPublished, createdById },
        });
    await tx.learningPathCourse.deleteMany({ where: { pathId: path.id } });
    await tx.learningPathCourse.createMany({
      data: courseIds.map((courseId, order) => ({ pathId: path.id, courseId, order })),
    });
    return tx.learningPath.findUnique({ where: { id: path.id }, include: pathCoursesInclude });
  });
}

export function deletePath(id) {
  return prisma.learningPath.delete({ where: { id } });
}
