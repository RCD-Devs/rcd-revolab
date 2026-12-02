import prisma from '../config/db.js';

export function findNotificationsForUser(userId, take = 30) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take,
  });
}

export function findNotificationById(id) {
  return prisma.notification.findUnique({ where: { id } });
}

export function markNotificationRead(id) {
  return prisma.notification.update({ where: { id }, data: { isRead: true } });
}

export function markAllRead(userId) {
  return prisma.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } });
}

export function createNotifications(rows) {
  return prisma.notification.createMany({ data: rows });
}

export async function findActiveUserIds(where = {}) {
  const users = await prisma.user.findMany({ where: { isActive: true, ...where }, select: { id: true } });
  return users.map((user) => user.id);
}
