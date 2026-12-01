import * as lessonRepository from '../repositories/lesson-repository.js';
import { recalculateEnrollmentProgress, ensureCourseAccess } from './enrollment.js';
import { getStorageProvider } from '../integrations/storage/storage-provider.js';

function formatDuration(seconds) {
  if (!seconds && seconds !== 0) return '';
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

// Arma todo lo que necesita la pagina de una leccion: la leccion actual,
// el modulo (con progreso real por leccion para el sidebar), navegacion
// anterior/siguiente y, si la leccion tiene quiz, sus metadatos.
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
    moduleItem.lessons.map((lesson) => ({ ...lesson, modulePath: moduleItem.slug })),
  );
  const lessonIndex = allLessons.findIndex(
    (item) => item.modulePath === moduleSlug && item.slug === lessonSlug,
  );
  if (lessonIndex === -1) return null;

  const currentLesson = allLessons[lessonIndex];
  const currentModule = course.modules.find((moduleItem) => moduleItem.slug === moduleSlug);

  const progressRows = await lessonRepository.findLessonProgressForCourse(userId, course.id);
  const progressMap = new Map(progressRows.map((row) => [row.lessonId, row.completed]));

  const completedCount = allLessons.filter((item) => progressMap.get(item.id)).length;
  const progressPercent =
    allLessons.length === 0 ? 0 : Math.round((completedCount / allLessons.length) * 100);

  const pathOf = (item) => `${item.modulePath ?? currentModule.slug}/${item.slug}`;

  return {
    course: { id: course.slug, title: course.title, image: course.coverImageUrl },
    module: {
      title: currentModule.title,
      lessons: currentModule.lessons.map((item) => ({
        id: item.id,
        title: item.title,
        path: `${currentModule.slug}/${item.slug}`,
        duration: formatDuration(item.durationSeconds),
        completed: progressMap.get(item.id) ?? false,
      })),
      exam: course.finalExam
        ? { title: course.finalExam.title, locked: progressPercent < 100 }
        : null,
    },
    lesson: {
      id: currentLesson.id,
      title: currentLesson.title,
      path: pathOf(currentLesson),
      videoUrl: currentLesson.videoKey
        ? await getStorageProvider().getPublicUrl(currentLesson.videoKey)
        : null,
      materials: (currentLesson.materials ?? []).map((material) => ({
        id: material.id,
        fileName: material.fileName,
        fileUrl: material.fileUrl,
      })),
    },
    previousLesson: lessonIndex > 0 ? { path: pathOf(allLessons[lessonIndex - 1]) } : null,
    nextLesson:
      lessonIndex < allLessons.length - 1 ? { path: pathOf(allLessons[lessonIndex + 1]) } : null,
    progress: progressPercent,
    transcript: currentLesson.transcript ?? [],
    lessonLabel: `${currentModule.title} • ${currentLesson.title}`,
    quiz: currentLesson.quiz
      ? { title: currentLesson.quiz.title, description: currentLesson.quiz.description }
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
    transcript: lesson.transcript ?? [],
    videoUrl: lesson.videoKey ? await getStorageProvider().getPublicUrl(lesson.videoKey) : null,
    documentUrl: lesson.documentUrl,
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

export async function completeLesson(lessonId, userId, role) {
  const lesson = await lessonRepository.findLessonById(lessonId);
  if (!lesson) return null;

  const access = await ensureCourseAccess({ userId, role, course: lesson.module.course });
  if (!access.allowed) return { accessDenied: true, message: access.message };

  await lessonRepository.upsertLessonProgress(userId, lessonId, {
    completed: true,
    completedAt: new Date(),
  });

  const enrollment = await recalculateEnrollmentProgress(userId, lesson.module.course);

  return {
    lessonId,
    completed: true,
    courseProgressPercent: enrollment.progressPercent,
    courseStatus: enrollment.status,
    certificateId: enrollment.certificateId,
  };
}

export async function updateLessonPosition(lessonId, userId, positionSeconds, role) {
  const lesson = await lessonRepository.findLessonById(lessonId);
  if (!lesson) return null;

  const access = await ensureCourseAccess({ userId, role, course: lesson.module.course });
  if (!access.allowed) return { accessDenied: true, message: access.message };

  const progress = await lessonRepository.upsertLessonProgress(userId, lessonId, {
    lastPositionSeconds: positionSeconds,
  });

  return { lessonId, lastPositionSeconds: progress.lastPositionSeconds };
}
