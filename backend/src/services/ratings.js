import * as ratingRepository from '../repositories/rating-repository.js';
import * as courseRepository from '../repositories/course-repository.js';
import * as lessonRepository from '../repositories/lesson-repository.js';

export async function getRatingSummary(courseId) {
  const { average, count } = await ratingRepository.findRatingSummary(courseId);
  return { average: average === null ? null : Math.round(average * 10) / 10, count };
}

export async function getCourseReviews(courseId) {
  const ratings = await ratingRepository.findRecentRatings(courseId);
  return ratings.map((rating) => ({
    stars: rating.stars,
    comment: rating.comment,
    authorName: rating.user.nombre,
    authorAvatar: rating.user.avatarUrl,
    updatedAt: rating.updatedAt,
  }));
}

// Valora quien esta inscrito (no DROPPED). Volver a valorar reemplaza la anterior.
export async function rateCourse(userId, courseSlug, { stars, comment } = {}) {
  const course = await courseRepository.findCourseForAccessBySlug(courseSlug);
  if (!course) return null;

  const value = Number(stars);
  if (!Number.isInteger(value) || value < 1 || value > 5) {
    return { error: 'La valoración debe ser de 1 a 5 estrellas.' };
  }
  const text = typeof comment === 'string' ? comment.trim() : '';
  if (text.length > 1000) return { error: 'El comentario admite hasta 1000 caracteres.' };

  const enrollment = await lessonRepository.findEnrollment(userId, course.id);
  if (!enrollment || enrollment.status === 'DROPPED') {
    return { error: 'Inscríbete en el curso para valorarlo.', status: 403 };
  }

  await ratingRepository.upsertRating(userId, course.id, { stars: value, comment: text || null });
  return {
    rating: { stars: value, comment: text || null },
    summary: await getRatingSummary(course.id),
  };
}
