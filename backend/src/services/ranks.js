import * as profileRepository from '../repositories/profile-repository.js';
import { notify } from './notifications.js';

// Rango que corresponde a `count` cursos completados (ranks en orden ascendente).
export function rankForCount(ranks, count) {
  return ranks.filter((rank) => rank.minCompletedCourses <= count).at(-1) ?? null;
}

// Sube de rango si los cursos completados alcanzan uno superior al actual.
// Nunca baja (un admin pudo asignar uno a mano, o un curso pudo borrarse).
export async function promoteRankIfEarned(userId) {
  const [ranks, user, count] = await Promise.all([
    profileRepository.findAllRanksOrdered(),
    profileRepository.findUserProfile(userId),
    profileRepository.countCompletedCourses(userId),
  ]);
  const earned = rankForCount(ranks, count);
  if (!user || !earned || (user.rank && user.rank.order >= earned.order)) return null;

  await profileRepository.updateUserRank(userId, earned.id);
  await notify(userId, {
    title: `¡Subiste a ${earned.title}!`,
    description: `Ya completaste ${count} ${count === 1 ? 'curso' : 'cursos'}.`,
    type: 'rank',
    link: '/perfil',
  });
  return earned;
}

export async function listRanks() {
  const ranks = await profileRepository.findAllRanksOrdered();
  return ranks.map((rank) => ({
    id: rank.id,
    key: rank.key,
    title: rank.title,
    category: rank.category,
    minCompletedCourses: rank.minCompletedCourses,
  }));
}
