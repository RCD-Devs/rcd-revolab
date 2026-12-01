import * as lessonRepository from '../repositories/lesson-repository.js';
import { recalculateEnrollmentProgress, ensureCourseAccess, toPercent } from './enrollment.js';
import { getStorageProvider } from '../integrations/storage/storage-provider.js';

// Umbral de reproduccion para completar una leccion de video (spec §6).
export const VIDEO_COMPLETION_RATIO = 0.8;

function formatDuration(seconds) {
  if (!seconds && seconds !== 0) return '';
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

// Arma todo lo que necesita la pagina de una leccion: la leccion actual (con
// su contenido segun el tipo), el temario completo con progreso real por
// leccion, navegacion anterior/siguiente, y el examen final si existe.
//
// La URL publica identifica la leccion por (moduleSlug, lessonSlug), no por
// su id interno — el id sigue existiendo y se usa para las llamadas a la
// API (marcar completada, quiz, posicion), pero nunca aparece en la URL.
export async function getLessonPageData(courseSlug, moduleSlug, lessonSlug, userId, role) {
  const course = await lessonRepository.findCourseStructureBySlug(courseSlug);
  if (!course) return null;

  const access = await ensureCourseAccess({ userId, role, course });
  if (!access.allowed) return { accessDenied: true, message: access.message };

  const allLessons = course.modules.flatMap((moduleItem) =>
    moduleItem.lessons.map((lesson) => ({ ...lesson, path: `${moduleItem.slug}/${lesson.slug}` })),
  );
  const lessonIndex = allLessons.findIndex((item) => item.path === `${moduleSlug}/${lessonSlug}`);
  if (lessonIndex === -1) return null;

  const currentLesson = allLessons[lessonIndex];
  const currentModule = course.modules.find((moduleItem) => moduleItem.slug === moduleSlug);

  const progressRows = await lessonRepository.findLessonProgressForCourse(userId, course.id);
  const progressByLesson = new Map(progressRows.map((row) => [row.lessonId, row]));
  const isDone = (lessonId) => progressByLesson.get(lessonId)?.completed ?? false;

  const completedCount = allLessons.filter((item) => isDone(item.id)).length;
  const allLessonsDone = allLessons.length > 0 && completedCount === allLessons.length;
  const currentProgress = progressByLesson.get(currentLesson.id);

  return {
    course: { id: course.slug, title: course.title, image: course.coverImageUrl },
    isPreview: Boolean(access.privileged),
    modules: course.modules.map((moduleItem) => ({
      id: moduleItem.id,
      title: moduleItem.title,
      lessons: moduleItem.lessons.map((item) => ({
        id: item.id,
        title: item.title,
        type: item.type,
        path: `${moduleItem.slug}/${item.slug}`,
        duration: formatDuration(item.durationSeconds),
        completed: isDone(item.id),
      })),
    })),
    exam: course.finalExam
      ? { title: course.finalExam.title, locked: !allLessonsDone && !access.privileged }
      : null,
    lesson: {
      id: currentLesson.id,
      title: currentLesson.title,
      type: currentLesson.type,
      path: currentLesson.path,
      content: currentLesson.content ?? '',
      durationSeconds: currentLesson.durationSeconds,
      completed: isDone(currentLesson.id),
      lastPositionSeconds: currentProgress?.lastPositionSeconds ?? 0,
      videoUrl: currentLesson.videoKey
        ? await getStorageProvider().getPublicUrl(currentLesson.videoKey)
        : null,
      materials: (currentLesson.materials ?? []).map((material) => ({
        id: material.id,
        fileName: material.fileName,
        fileUrl: material.fileUrl,
      })),
    },
    previousLesson: lessonIndex > 0 ? { path: allLessons[lessonIndex - 1].path } : null,
    nextLesson:
      lessonIndex < allLessons.length - 1 ? { path: allLessons[lessonIndex + 1].path } : null,
    progress: toPercent({ total: allLessons.length, completed: completedCount }),
    transcript: currentLesson.transcript ?? [],
    lessonLabel: `${currentModule.title} • ${currentLesson.title}`,
    quiz: currentLesson.quiz
      ? {
          title: currentLesson.quiz.title,
          description: currentLesson.quiz.description,
          questionCount: currentLesson.quiz._count.questions,
        }
      : null,
  };
}

export async function getLessonForUser(lessonId, userId, role) {
  const lesson = await lessonRepository.findLessonById(lessonId);
  if (!lesson) return null;

  const access = await ensureCourseAccess({ userId, role, course: lesson.module.course });
  if (!access.allowed) return { accessDenied: true, message: access.message };

  const progress = await lessonRepository.findLessonProgress(userId, lessonId);

  return {
    id: lesson.id,
    title: lesson.title,
    type: lesson.type,
    order: lesson.order,
    durationSeconds: lesson.durationSeconds,
    content: lesson.content ?? '',
    transcript: lesson.transcript ?? [],
    videoUrl: lesson.videoKey ? await getStorageProvider().getPublicUrl(lesson.videoKey) : null,
    course: {
      id: lesson.module.course.slug,
      title: lesson.module.course.title,
    },
    progress: {
      completed: progress?.completed ?? false,
      lastPositionSeconds: progress?.lastPositionSeconds ?? 0,
    },
  };
}

// Marca completada y recalcula el curso (puede emitir el certificado).
// Tambien lo usa el quiz de leccion al aprobarse.
export async function markLessonCompleted(lesson, userId) {
  await lessonRepository.upsertLessonProgress(userId, lesson.id, {
    completed: true,
    completedAt: new Date(),
  });
  const enrollment = await recalculateEnrollmentProgress(userId, lesson.module.course);
  return {
    lessonId: lesson.id,
    completed: true,
    courseProgressPercent: enrollment.progressPercent,
    courseStatus: enrollment.status,
    certificateId: enrollment.certificateId,
  };
}

// Reglas por tipo (spec §6): TEXT se completa al abrirla; VIDEO al llegar al
// 80% de la duracion (la posicion la reporta el reproductor); QUIZ solo
// aprobando su quiz. Admin/dueño pueden marcar cualquiera (vista previa).
export async function completeLesson(lessonId, userId, role) {
  const lesson = await lessonRepository.findLessonById(lessonId);
  if (!lesson) return null;

  const access = await ensureCourseAccess({ userId, role, course: lesson.module.course });
  if (!access.allowed) return { accessDenied: true, message: access.message };

  if (!access.privileged) {
    if (lesson.type === 'QUIZ') {
      return { accessDenied: true, message: 'Esta lección se completa aprobando su quiz.' };
    }
    if (lesson.type === 'VIDEO' && lesson.videoKey && lesson.durationSeconds) {
      const progress = await lessonRepository.findLessonProgress(userId, lessonId);
      const watched = progress?.lastPositionSeconds ?? 0;
      if (watched < lesson.durationSeconds * VIDEO_COMPLETION_RATIO) {
        return {
          accessDenied: true,
          message: 'Mira al menos el 80% del video para completar la lección.',
        };
      }
    }
  }

  return markLessonCompleted(lesson, userId);
}

export async function updateLessonPosition(lessonId, userId, positionSeconds, role) {
  const lesson = await lessonRepository.findLessonById(lessonId);
  if (!lesson) return null;

  const access = await ensureCourseAccess({ userId, role, course: lesson.module.course });
  if (!access.allowed) return { accessDenied: true, message: access.message };

  // No mas alla de la duracion real (si se conoce).
  const capped = lesson.durationSeconds
    ? Math.min(positionSeconds, lesson.durationSeconds)
    : positionSeconds;
  const progress = await lessonRepository.upsertLessonProgress(userId, lessonId, {
    lastPositionSeconds: Math.round(capped),
  });

  return { lessonId, lastPositionSeconds: progress.lastPositionSeconds };
}
