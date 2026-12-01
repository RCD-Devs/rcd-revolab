import * as lessonRepository from '../repositories/lesson-repository.js';
import * as profileRepository from '../repositories/profile-repository.js';
import * as quizRepository from '../repositories/quiz-repository.js';
import { issueCertificate } from './certificates.js';

const SPECIALIST_RANK_KEY = 'especialista';

// Gate de acceso al contenido de un curso (lecciones, quizzes, examen).
// Admin y el instructor dueño del curso siempre pasan. Para el resto, si
// el curso exige rango Especialista o superior y el usuario no lo tiene,
// se bloquea. Si pasa, se asegura su Enrollment (se crea en el primer
// acceso real al contenido; si ya existe no se toca su progreso/estado).
export async function ensureCourseAccess({ userId, role, course }) {
  const isAdmin = role === 'ADMIN';
  const isOwnerInstructor = role === 'INSTRUCTOR' && course.instructorId === userId;
  if (isAdmin || isOwnerInstructor) return { allowed: true, privileged: true };

  // Borradores (y cualquier estado no publicado) solo los ve su dueño o un
  // admin. Antes cualquiera con el slug entraba y quedaba inscrito.
  if (course.status !== 'PUBLISHED') {
    return {
      allowed: false,
      reason: 'NOT_PUBLISHED',
      message: 'Este curso no está disponible.',
    };
  }

  if (course.enrollmentRequirement === 'RANK_SPECIALIST') {
    const [profile, requiredRank] = await Promise.all([
      profileRepository.findUserProfile(userId),
      profileRepository.findRankByKey(SPECIALIST_RANK_KEY),
    ]);
    const userOrder = profile?.rank?.order ?? -1;
    const requiredOrder = requiredRank?.order ?? 0;

    if (userOrder < requiredOrder) {
      return {
        allowed: false,
        reason: 'RANK_REQUIRED',
        message: `Este curso requiere el rango ${requiredRank?.title ?? 'Especialista de Misión'} o superior.`,
      };
    }
  }

  await lessonRepository.ensureEnrollment(userId, course.id);
  return { allowed: true };
}

// "Cancelar inscripción": el usuario decide dejar de tomar el curso. No
// borra el Enrollment ni el LessonProgress ya generado - solo cambia el
// estado a DROPPED. Si vuelve a entrar a una leccion del curso mas
// adelante, ensureEnrollment lo reactiva a IN_PROGRESS conservando ese
// historial (ver comentario ahi).
export async function dropEnrollment(userId, courseSlug) {
  const result = await lessonRepository.dropEnrollmentByCourseSlug(userId, courseSlug);
  return { dropped: result.count > 0 };
}

export async function hasCompletedAllLessons(userId, courseId) {
  const [total, completed] = await Promise.all([
    lessonRepository.countCourseLessons(courseId),
    lessonRepository.countCompletedLessonsForUser(userId, courseId),
  ]);
  return total > 0 && completed >= total;
}

// Recalcula el progreso de un usuario en un curso a partir de sus
// LessonProgress reales, y actualiza (o crea) el Enrollment. Si el curso
// tiene examen final, completar todas las lecciones no basta para pasar
// a COMPLETED: hace falta ademas haber aprobado ese examen.
//
// Unico punto donde se emite el certificado (spec §6): al quedar el curso
// COMPLETED, venga de la ultima leccion o del examen. Antes solo se emitia
// al aprobar el examen, asi que cursos sin examen nunca certificaban y el
// examen certificaba aunque faltaran lecciones.
// `course` necesita: id, slug, title, autoCertificate, instructor.nombre.
export async function recalculateEnrollmentProgress(userId, course) {
  const courseId = course.id;
  const [total, completed, finalExamId] = await Promise.all([
    lessonRepository.countCourseLessons(courseId),
    lessonRepository.countCompletedLessonsForUser(userId, courseId),
    lessonRepository.findCourseFinalExamId(courseId),
  ]);

  const allLessonsDone = total > 0 && completed >= total;
  const examPassed = finalExamId
    ? await quizRepository.hasPassedAttempt(userId, finalExamId)
    : true;
  const isCompleted = allLessonsDone && examPassed;

  const progressPercent = total === 0 ? 0 : Math.round((completed / total) * 100);

  const enrollment = await lessonRepository.upsertEnrollment(userId, courseId, {
    progressPercent,
    status: isCompleted ? 'COMPLETED' : 'IN_PROGRESS',
    ...(isCompleted ? { completedAt: new Date() } : {}),
  });

  const certificate =
    isCompleted && course.autoCertificate ? await issueCertificate({ userId, course }) : null;

  return { ...enrollment, certificateId: certificate?.id ?? null };
}
