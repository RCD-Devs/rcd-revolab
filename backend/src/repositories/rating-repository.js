import prisma from '../config/db.js';

export async function findRatingSummary(courseId) {
  const result = await prisma.courseRating.aggregate({
    where: { courseId },
    _avg: { stars: true },
    _count: { _all: true },
  });
  return { average: result._avg.stars, count: result._count._all };
}

export function findUserRating(userId, courseId) {
  return prisma.courseRating.findUnique({ where: { userId_courseId: { userId, courseId } } });
}

export function findRecentRatings(courseId, take = 10) {
  return prisma.courseRating.findMany({
    where: { courseId, comment: { not: null } },
    orderBy: { updatedAt: 'desc' },
    take,
    include: { user: { select: { nombre: true, avatarUrl: true } } },
  });
}

export function upsertRating(userId, courseId, { stars, comment }) {
  return prisma.courseRating.upsert({
    where: { userId_courseId: { userId, courseId } },
    update: { stars, comment },
    create: { userId, courseId, stars, comment },
  });
}
