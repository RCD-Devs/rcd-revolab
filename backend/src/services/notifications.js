import * as notificationRepository from '../repositories/notification-repository.js';

function mapNotification(notification) {
  return {
    id: notification.id,
    title: notification.title,
    description: notification.description,
    type: notification.type,
    link: notification.link,
    isRead: notification.isRead,
    createdAt: notification.createdAt,
  };
}

export async function getNotifications(userId) {
  const notifications = await notificationRepository.findNotificationsForUser(userId);
  return notifications.map(mapNotification);
}

export async function markAsRead(notificationId, userId) {
  const notification = await notificationRepository.findNotificationById(notificationId);
  if (!notification || notification.userId !== userId) return null;

  const updated = await notificationRepository.markNotificationRead(notificationId);
  return { id: updated.id, isRead: updated.isRead };
}

export async function markAllAsRead(userId) {
  const result = await notificationRepository.markAllRead(userId);
  return { updated: result.count };
}

// Crea un aviso por persona. Nunca rompe la accion que lo origina: si falla,
// queda en el log y la operacion principal sigue.
export async function notify(userIds, { title, description, type, link = null }) {
  const ids = [...new Set([].concat(userIds).filter(Boolean))];
  if (ids.length === 0) return;
  try {
    await notificationRepository.createNotifications(
      ids.map((userId) => ({ userId, title, description, type, link })),
    );
  } catch (error) {
    console.error('[notifications] no se pudo crear el aviso', error);
  }
}

export async function notifyAdmins(payload, { exceptUserId } = {}) {
  const ids = await notificationRepository.findActiveUserIds({ role: 'ADMIN' });
  await notify(ids.filter((id) => id !== exceptUserId), payload);
}

export async function notifyAllActive(payload, { exceptUserId } = {}) {
  const ids = await notificationRepository.findActiveUserIds();
  await notify(ids.filter((id) => id !== exceptUserId), payload);
}
