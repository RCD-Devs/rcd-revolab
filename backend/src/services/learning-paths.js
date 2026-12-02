import * as pathRepository from '../repositories/learning-path-repository.js';
import { slugify } from '../validations/slug.js';
import { toPercent } from './enrollment.js';

// Ruta de aprendizaje: secuencia ordenada de cursos publicados. La arman
// instructores (las suyas) y admins (todas). Se recomienda seguir el orden,
// pero cada curso se toma con su propia inscripcion.

const MAX_COURSES = 30;

function canManage(path, actor) {
  return actor.role === 'ADMIN' || (actor.role === 'INSTRUCTOR' && path.createdById === actor.id);
}

// Para alumnos solo cuentan los cursos que siguen publicados.
function visibleCourses(path) {
  return path.courses.filter((item) => item.course.status === 'PUBLISHED');
}

async function progressFor(userId, courses) {
  if (!userId || courses.length === 0) return new Map();
  const enrollments = await pathRepository.findUserEnrollments(
    userId,
    courses.map((item) => item.course.id),
  );
  return new Map(enrollments.map((enrollment) => [enrollment.courseId, enrollment.status]));
}

function mapCourse(item, status) {
  return {
    id: item.course.slug,
    title: item.course.title,
    description: item.course.description,
    image: item.course.coverImageUrl,
    level: item.course.level,
    status: status === 'DROPPED' ? null : (status ?? null),
  };
}

function summarize(path, courses, statusByCourse) {
  const completed = courses.filter((item) => statusByCourse.get(item.course.id) === 'COMPLETED').length;
  return {
    id: path.slug,
    title: path.title,
    description: path.description,
    author: path.createdBy?.nombre ?? null,
    courseCount: courses.length,
    completedCount: completed,
    progress: toPercent({ total: courses.length, completed }),
  };
}

export async function listLearningPaths(viewerId = null) {
  const paths = await pathRepository.findPublishedPaths();
  return Promise.all(
    paths.map(async (path) => {
      const courses = visibleCourses(path);
      const statusByCourse = await progressFor(viewerId, courses);
      return {
        ...summarize(path, courses, statusByCourse),
        courses: courses.slice(0, 4).map((item) => mapCourse(item, statusByCourse.get(item.course.id))),
      };
    }),
  );
}

// Detalle con el estado de cada curso para quien mira y el siguiente a tomar.
// Una ruta sin publicar solo la ve quien puede editarla (vista previa).
export async function getLearningPath(slug, viewer = null) {
  const path = await pathRepository.findPathBySlug(slug);
  if (!path) return null;
  if (!path.isPublished && !(viewer && canManage(path, viewer))) return null;

  const courses = visibleCourses(path);
  const statusByCourse = await progressFor(viewer?.id, courses);
  const mapped = courses.map((item) => mapCourse(item, statusByCourse.get(item.course.id)));
  return {
    ...summarize(path, courses, statusByCourse),
    isPublished: path.isPublished,
    courses: mapped,
    nextCourseId: mapped.find((course) => course.status !== 'COMPLETED')?.id ?? null,
  };
}

// --- Constructor (instructor / admin) ---------------------------------

function mapForEdit(path) {
  return {
    id: path.id,
    slug: path.slug,
    title: path.title,
    description: path.description ?? '',
    isPublished: path.isPublished,
    author: path.createdBy?.nombre ?? null,
    courses: path.courses.map((item) => ({
      id: item.course.slug,
      title: item.course.title,
      status: item.course.status,
    })),
  };
}

export async function listManagedPaths(actor) {
  const paths = await pathRepository.findPathsForManager({
    userId: actor.id,
    isAdmin: actor.role === 'ADMIN',
  });
  return paths.map(mapForEdit);
}

async function uniqueSlug(title) {
  const base = slugify(title) || 'ruta';
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    if (!(await pathRepository.slugExists(candidate))) return candidate;
  }
  return `${base}-${Date.now()}`;
}

// Crea (pathId null) o reemplaza una ruta. courseIds = slugs en orden.
export async function saveLearningPath(actor, pathId, payload = {}) {
  if (actor.role !== 'ADMIN' && actor.role !== 'INSTRUCTOR') return null;

  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  if (!title || title.length > 120) return { error: 'El título es obligatorio (hasta 120 caracteres).' };
  const description = typeof payload.description === 'string' ? payload.description.trim() : '';
  if (description.length > 1000) return { error: 'La descripción admite hasta 1000 caracteres.' };

  const slugs = Array.isArray(payload.courseIds) ? payload.courseIds : [];
  if (!slugs.every((slug) => typeof slug === 'string') || new Set(slugs).size !== slugs.length) {
    return { error: 'La lista de cursos no es válida.' };
  }
  if (slugs.length > MAX_COURSES) return { error: `Una ruta admite hasta ${MAX_COURSES} cursos.` };
  const isPublished = payload.isPublished === true;
  if (isPublished && slugs.length < 2) {
    return { error: 'Para publicar la ruta agrega al menos 2 cursos.' };
  }

  const found = await pathRepository.findPublishableCoursesBySlugs(slugs);
  if (found.length !== slugs.length) {
    return { error: 'Solo se pueden agregar cursos publicados y públicos.' };
  }
  const idBySlug = new Map(found.map((course) => [course.slug, course.id]));

  let existing = null;
  if (pathId) {
    const managed = await pathRepository.findPathsForManager({ userId: actor.id, isAdmin: actor.role === 'ADMIN' });
    existing = managed.find((path) => path.id === pathId);
    if (!existing) return null;
  }

  const saved = await pathRepository.savePath({
    id: existing?.id,
    slug: existing ? undefined : await uniqueSlug(title),
    title,
    description: description || null,
    isPublished,
    createdById: actor.id,
    courseIds: slugs.map((slug) => idBySlug.get(slug)),
  });
  return { path: mapForEdit(saved) };
}

export async function deleteLearningPath(actor, pathId) {
  const managed = await pathRepository.findPathsForManager({ userId: actor.id, isAdmin: actor.role === 'ADMIN' });
  const path = managed.find((item) => item.id === pathId);
  if (!path) return null;
  await pathRepository.deletePath(path.id);
  return { deleted: true };
}
