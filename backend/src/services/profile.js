import * as profileRepository from '../repositories/profile-repository.js';
import * as lessonRepository from '../repositories/lesson-repository.js';
import * as courseRepository from '../repositories/course-repository.js';
import { toPercent } from './enrollment.js';
import { getStorageProvider } from '../integrations/storage/storage-provider.js';
import { hashPassword, verifyPassword } from '../auth/password.js';

export async function getProfile(userId) {
  const user = await profileRepository.findUserProfile(userId);
  if (!user) return null;

  return {
    id: user.id,
    name: user.nombre,
    email: user.email,
    avatar: user.avatarUrl,
    department: user.department?.label ?? null,
    rank: user.rank ? { key: user.rank.key, title: user.rank.title } : null,
  };
}

const STATUS_BY_QUERY = { 'in-progress': 'IN_PROGRESS', completed: 'COMPLETED' };

export async function getProfileCourses(userId, statusQuery) {
  if (statusQuery === 'certificates') {
    const certificates = await profileRepository.findCertificatesByUser(userId);
    return certificates.map((certificate) => ({
      id: certificate.id,
      title: certificate.course.title,
      courseId: certificate.course.slug,
      issuedAt: certificate.issuedAt,
    }));
  }

  const status = STATUS_BY_QUERY[statusQuery] ?? 'IN_PROGRESS';
  const enrollments = await profileRepository.findEnrollmentsByStatus(userId, status);
  if (enrollments.length === 0) return [];

  const progressByCourse = await lessonRepository.findProgressByCourse(
    userId,
    enrollments.map((enrollment) => enrollment.courseId),
  );

  // "Continuar" lleva a la primera leccion pendiente.
  // ponytail: 2 queries por curso en progreso; agrupar si la lista crece.
  const nextPaths = await Promise.all(
    enrollments.map(async (enrollment) => {
      if (status !== 'IN_PROGRESS') return null;
      const [paths, rows] = await Promise.all([
        courseRepository.findLessonPaths(enrollment.courseId),
        lessonRepository.findLessonProgressForCourse(userId, enrollment.courseId),
      ]);
      const done = new Set(rows.filter((row) => row.completed).map((row) => row.lessonId));
      return (paths.find((lesson) => !done.has(lesson.id)) ?? paths[0])?.path ?? null;
    }),
  );

  return enrollments.map((enrollment, index) => ({
    id: enrollment.course.slug,
    title: enrollment.course.title,
    image: enrollment.course.coverImageUrl,
    progress: toPercent(progressByCourse.get(enrollment.courseId)),
    nextLessonPath: nextPaths[index],
  }));
}

// Rango actual, el siguiente y cuanto falta: se sube por cursos completados
// (ver ranks.js).
export async function getProfileRank(userId) {
  const [user, ranks, completedCourses] = await Promise.all([
    profileRepository.findUserProfile(userId),
    profileRepository.findAllRanksOrdered(),
    profileRepository.countCompletedCourses(userId),
  ]);
  if (!user) return null;

  const currentIndex = user.rank ? ranks.findIndex((rank) => rank.key === user.rank.key) : -1;
  const nextRank = ranks[currentIndex + 1] ?? null;
  const mapRank = (rank) => ({
    key: rank.key,
    title: rank.title,
    category: rank.category,
    minCompletedCourses: rank.minCompletedCourses,
  });

  return {
    current: user.rank ? mapRank(ranks[currentIndex]) : null,
    next: nextRank ? mapRank(nextRank) : null,
    completedCourses,
    remainingCourses: nextRank ? Math.max(nextRank.minCompletedCourses - completedCourses, 0) : 0,
    allRanks: ranks.map(mapRank),
  };
}

export async function updateProfileBasics(userId, { name }) {
  const data = {};
  if (typeof name === 'string' && name.trim()) data.nombre = name.trim().slice(0, 120);

  const updated = await profileRepository.updateUserProfile(userId, data);
  return { name: updated.nombre };
}

export async function updateProfileAvatar(userId, buffer, contentType) {
  const storage = getStorageProvider();
  const key = `avatars/${userId}-${Date.now()}`;
  await storage.upload(key, buffer, contentType);
  const url = await storage.getPublicUrl(key);

  const updated = await profileRepository.updateUserProfile(userId, { avatarUrl: url });
  return { avatar: updated.avatarUrl };
}

export async function changePassword(userId, currentPassword, newPassword) {
  const user = await profileRepository.findUserPasswordHash(userId);
  if (!user) return { ok: false, error: 'Usuario no encontrado' };

  const isValid = await verifyPassword(currentPassword, user.passwordHash);
  if (!isValid) return { ok: false, error: 'La contraseña actual no es correcta' };

  if (!newPassword || newPassword.length < 8) {
    return { ok: false, error: 'La nueva contraseña debe tener al menos 8 caracteres' };
  }

  const passwordHash = await hashPassword(newPassword);
  await profileRepository.updateUserProfile(userId, { passwordHash });
  return { ok: true };
}
