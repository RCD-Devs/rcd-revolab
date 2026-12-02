import * as lessonRepository from '../repositories/lesson-repository.js';
import * as profileRepository from '../repositories/profile-repository.js';
import * as quizRepository from '../repositories/quiz-repository.js';
import * as courseRepository from '../repositories/course-repository.js';
import { issueCertificate } from './certificates.js';
import { promoteRankIfEarned } from './ranks.js';

export function toPercent({ total, completed }) {
  return total === 0 ? 0 : Math.round((completed / total) * 100);
}

// Admin y el instructor dueño del curso: ven y prueban todo (vista previa),
// esten o no inscritos y este o no publicado.
export function isPrivileged({ userId, role, course }) {
  return role === 'ADMIN' || (role === 'INSTRUCTOR' && course.instructorId === userId);
}

// Curso exclusivo: `course.requiredRank` ({ order, title }) o null si es abierto.
async function checkRankRequirement(userId, course) {
  if (!course.requiredRank) return null;

  const profile = await profileRepository.findUserProfile(userId);
  if ((profile?.rank?.order ?? -1) >= course.requiredRank.order) return null;

  return {
    allowed: false,
    reason: 'RANK_REQUIRED',
    message: `Este curso es exclusivo para el rango ${course.requiredRank.title} o superior.`,
  };
}

// Gate del contenido de un curso (lecciones, quizzes, examen). Para alumnos:
// curso publicado (o archivado, para quien ya estaba inscrito) + rango si se
// exige + inscripcion activa (no DROPPED).
// Ya no inscribe solo al abrir una leccion: la inscripcion es explicita
// (enrollInCourse) y "cancelar inscripcion" corta el acceso de verdad.
// `course` necesita: id, instructorId, status, requiredRank.
export async function ensureCourseAccess({ userId, role, course }) {
  if (isPrivileged({ userId, role, course })) return { allowed: true, privileged: true };

  if (course.status !== 'PUBLISHED' && course.status !== 'ARCHIVED') {
    return { allowed: false, reason: 'NOT_PUBLISHED', message: 'Este curso no está disponible.' };
  }

  // Archivado: no se exige rango de nuevo, solo inscripcion previa.
  if (course.status === 'PUBLISHED') {
    const rankDenied = await checkRankRequirement(userId, course);
    if (rankDenied) return rankDenied;
  }

  const enrollment = await lessonRepository.findEnrollment(userId, course.id);
  if (!enrollment || enrollment.status === 'DROPPED') {
    return {
      allowed: false,
      reason: 'NOT_ENROLLED',
      message: 'Inscríbete en el curso para acceder a su contenido.',
    };
  }
  return { allowed: true };
}

// Boton "Inscribirme". null si el curso no existe o no esta publicado (para
// quien no es dueño/admin); { error } si no cumple el rango.
export async function enrollInCourse(userId, role, courseSlug) {
  const course = await courseRepository.findCourseForAccessBySlug(courseSlug);
  if (!course) return null;
  const privileged = isPrivileged({ userId, role, course });
  if (!privileged && course.status !== 'PUBLISHED') return null;

  if (!privileged) {
    const rankDenied = await checkRankRequirement(userId, course);
    if (rankDenied) return { error: rankDenied.message };
  }

  await lessonRepository.ensureEnrollment(userId, course.id);
  return { enrolled: true };
}

// "Cancelar inscripción": no borra el Enrollment ni el LessonProgress ya
// generado, solo lo deja DROPPED (y eso corta el acceso). Volver a
// inscribirse lo reactiva conservando el historial.
export async function dropEnrollment(userId, courseSlug) {
  const result = await lessonRepository.dropEnrollmentByCourseSlug(userId, courseSlug);
  return { dropped: result.count > 0 };
}

export async function hasCompletedAllLessons(userId, courseId) {
  const progress = (await lessonRepository.findProgressByCourse(userId, [courseId])).get(courseId);
  return progress.total > 0 && progress.completed >= progress.total;
}

// Recalcula el estado de la inscripcion a partir del progreso real. El curso
// queda COMPLETED con el 100% de lecciones y, si tiene examen final, con el
// examen aprobado (puntaje >= umbral del examen, 80% por defecto).
//
// Unico punto donde se emite el certificado (spec §6): siempre que el curso
// queda COMPLETED, venga de la ultima leccion o del examen.
// `course` necesita: id, slug, title, instructor.nombre.
export async function recalculateEnrollmentProgress(userId, course) {
  const courseId = course.id;
  const [progress, finalExamId] = await Promise.all([
    lessonRepository.findProgressByCourse(userId, [courseId]).then((map) => map.get(courseId)),
    lessonRepository.findCourseFinalExamId(courseId),
  ]);

  const allLessonsDone = progress.total > 0 && progress.completed >= progress.total;
  const examPassed = finalExamId ? await quizRepository.hasPassedAttempt(userId, finalExamId) : true;
  const isCompleted = allLessonsDone && examPassed;

  const enrollment = await lessonRepository.upsertEnrollment(userId, courseId, {
    status: isCompleted ? 'COMPLETED' : 'IN_PROGRESS',
    ...(isCompleted ? { completedAt: new Date() } : {}),
  });

  const certificate = isCompleted ? await issueCertificate({ userId, course }) : null;
  if (isCompleted) await promoteRankIfEarned(userId);

  return {
    ...enrollment,
    progressPercent: toPercent(progress),
    certificateId: certificate?.id ?? null,
  };
}
