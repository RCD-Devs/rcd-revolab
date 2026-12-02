import * as courseRepository from '../repositories/course-repository.js';
import * as lessonRepository from '../repositories/lesson-repository.js';
import * as certificateRepository from '../repositories/certificate-repository.js';
import * as profileRepository from '../repositories/profile-repository.js';
import * as ratingRepository from '../repositories/rating-repository.js';
import { isPrivileged, toPercent } from './enrollment.js';
import { getRatingSummary, getCourseReviews } from './ratings.js';
import { sumVideoSeconds, formatCourseDuration } from '../utils/course-duration.js';

const FEATURED_LIMIT = 6;
const RECOMMENDED_LIMIT = 4;

function mapCourseSummary(course) {
  return {
    id: course.slug,
    title: course.title,
    description: course.description,
    image: course.coverImageUrl,
    level: course.level,
    duration: formatCourseDuration(sumVideoSeconds(course)),
    category: course.category?.label ?? null,
    categoryId: course.category?.slug ?? null,
    students: course._count.enrollments,
    instructor: course.instructor
      ? {
          name: course.instructor.nombre,
          avatarUrl: course.instructor.avatarUrl,
          role: course.instructor.department?.label ?? 'Instructor',
        }
      : null,
  };
}

export async function listCourses({ category, filter, search } = {}) {
  if (filter === 'nuevos') {
    const courses = await courseRepository.findNewestCourses(FEATURED_LIMIT);
    return courses.map(mapCourseSummary);
  }

  if (filter === 'populares') {
    const courses = await courseRepository.findMostPopularCourses(FEATURED_LIMIT);
    return courses.map(mapCourseSummary);
  }

  const courses = await courseRepository.findPublishedCourses({
    categorySlug: category,
    search,
  });
  return courses.map(mapCourseSummary);
}

export async function searchCourses(query) {
  if (!query?.trim()) return [];
  const courses = await courseRepository.findPublishedCourses({ search: query });
  return courses.map(mapCourseSummary);
}

// "Recomendado para ti": primero cursos del area de la persona que aun no
// toma, y se completa con los mas nuevos. Sin sesion: los mas nuevos.
export async function getRecommendedCourses(userId = null) {
  if (!userId) {
    const courses = await courseRepository.findNewestCourses(RECOMMENDED_LIMIT);
    return courses.map(mapCourseSummary);
  }
  const profile = await profileRepository.findUserProfile(userId);
  const courses = await courseRepository.findRecommendedCourses({
    userId,
    departmentId: profile?.departmentId ?? null,
    limit: RECOMMENDED_LIMIT,
  });
  return courses.map(mapCourseSummary);
}

// Publicado (oculto incluido: se llega con el enlace) para todos; archivado
// solo para quien ya estaba inscrito; borrador o en revision solo para su
// dueño o un admin, como vista previa.
async function canView(course, viewer) {
  if (course.status === 'PUBLISHED') return true;
  if (!viewer) return false;
  if (isPrivileged({ userId: viewer.id, role: viewer.role, course })) return true;
  if (course.status !== 'ARCHIVED') return false;
  const enrollment = await lessonRepository.findEnrollment(viewer.id, course.id);
  return Boolean(enrollment) && enrollment.status !== 'DROPPED';
}

// Estado del curso para quien lo mira: inscripcion, avance, proxima leccion
// pendiente (lo que abre "Continuar") y certificado si ya lo tiene.
async function getViewerState(viewer, course, lessonPaths) {
  const [enrollment, progressRows, certificate] = await Promise.all([
    lessonRepository.findEnrollment(viewer.id, course.id),
    lessonRepository.findLessonProgressForCourse(viewer.id, course.id),
    certificateRepository.findCertificate(viewer.id, course.id),
  ]);
  const done = new Set(progressRows.filter((row) => row.completed).map((row) => row.lessonId));
  const completed = lessonPaths.filter((lesson) => done.has(lesson.id)).length;
  const nextLesson = lessonPaths.find((lesson) => !done.has(lesson.id)) ?? lessonPaths[0] ?? null;

  return {
    privileged: isPrivileged({ userId: viewer.id, role: viewer.role, course }),
    enrollmentStatus: enrollment?.status ?? null,
    isEnrolled: Boolean(enrollment) && enrollment.status !== 'DROPPED',
    progress: toPercent({ total: lessonPaths.length, completed }),
    allLessonsDone: lessonPaths.length > 0 && completed === lessonPaths.length,
    nextLessonPath: nextLesson?.path ?? null,
    certificateId: certificate && !certificate.revokedAt ? certificate.id : null,
  };
}

export async function getCourseDetail(slug, viewer = null) {
  const course = await courseRepository.findCourseDetailBySlug(slug);
  if (!course || !(await canView(course, viewer))) return null;

  const [lessonPaths, rating, reviews, myRating] = await Promise.all([
    courseRepository.findLessonPaths(course.id),
    getRatingSummary(course.id),
    getCourseReviews(course.id),
    viewer ? ratingRepository.findUserRating(viewer.id, course.id) : null,
  ]);
  const firstLessonPath = lessonPaths[0]?.path ?? null;
  const durationText = formatCourseDuration(sumVideoSeconds(course));
  const lessons = course.modules.flatMap((moduleItem) => moduleItem.lessons);

  return {
    id: course.slug,
    title: course.title,
    description: course.description,
    // Nunca confiar en que un curso publicado llenó "Acerca de este
    // curso"/"Herramientas": about y learningOutcomes son String[] no
    // nulos, pero tools es Json? y queda null si nadie lo llenó — sin este
    // default, un .map() sobre null tumbaba toda la pagina (500).
    about: course.about ?? [],
    learningOutcomes: course.learningOutcomes ?? [],
    tools: course.tools ?? [],
    // Un borrador en vista previa puede no tener portada todavia.
    image: course.coverImageUrl ?? '/images/home/hero-bg.png',
    level: course.level,
    duration: durationText,
    videoHoursLabel: durationText,
    category: course.category?.label ?? null,
    categoryId: course.category?.slug ?? null,
    department: course.department?.label ?? null,
    students: course._count.enrollments,
    instructorName: course.instructor.nombre,
    instructorImage: course.instructor.avatarUrl,
    status: course.status,
    requiredRank: course.requiredRank?.title ?? null,
    rating,
    reviews,
    myRating: myRating ? { stars: myRating.stars, comment: myRating.comment } : null,
    firstLessonPath,
    lastLessonPath: lessonPaths.at(-1)?.path ?? null,
    lessonCount: lessonPaths.length,
    hasTranscripts: lessons.some((lesson) => lesson.transcript?.length > 0),
    hasFinalExam: Boolean(course.finalExam),
    isPreview: course.status === 'DRAFT' || course.status === 'REVIEW',
    viewer: viewer ? await getViewerState(viewer, course, lessonPaths) : null,
  };
}

function formatLessonDuration(seconds) {
  if (!seconds) return null;
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

// Temario publico del curso (para la pestaña "Contenido" antes de
// inscribirse): titulos y tipo de cada leccion, sin video_url ni contenido
// de texto — eso sigue gateado por enrollment en getLessonPageData.
export async function getCourseModules(slug, viewer = null) {
  const course = await courseRepository.findCourseModulesBySlug(slug);
  if (!course || !(await canView(course, viewer))) return null;

  return course.modules.map((moduleItem) => ({
    id: moduleItem.id,
    title: moduleItem.title,
    lessons: moduleItem.lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      type: lesson.type,
      duration: formatLessonDuration(lesson.durationSeconds),
    })),
  }));
}
