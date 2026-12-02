import prisma from '../config/db.js';

// modules/lessons solo trae durationSeconds: se usa para calcular la
// duracion total de video del curso (ver utils/course-duration.js), no se
// expone tal cual en la respuesta.
const videoDurationSelect = {
  modules: { select: { lessons: { select: { durationSeconds: true } } } },
};

const catalogCourseSelect = {
  id: true,
  slug: true,
  title: true,
  description: true,
  coverImageUrl: true,
  level: true,
  publishedAt: true,
  category: { select: { slug: true, label: true } },
  instructor: { select: { nombre: true, avatarUrl: true, department: { select: { label: true } } } },
  _count: { select: { enrollments: true } },
  ...videoDurationSelect,
};

const PUBLISHED_PUBLIC = { status: 'PUBLISHED', visibility: 'PUBLIC' };

export function findPublishedCourses({ categorySlug, search } = {}) {
  return prisma.course.findMany({
    where: {
      ...PUBLISHED_PUBLIC,
      ...(categorySlug ? { category: { slug: categorySlug } } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    select: catalogCourseSelect,
    orderBy: { publishedAt: 'desc' },
  });
}

export function findNewestCourses(limit) {
  return prisma.course.findMany({
    where: PUBLISHED_PUBLIC,
    select: catalogCourseSelect,
    orderBy: { publishedAt: 'desc' },
    take: limit,
  });
}

// Cursos del area primero (sin los que la persona ya toma), luego los mas
// nuevos hasta completar `limit`.
export async function findRecommendedCourses({ userId, departmentId, limit }) {
  const notTaken = { enrollments: { none: { userId, status: { not: 'DROPPED' } } } };
  const fromArea = departmentId
    ? await prisma.course.findMany({
        where: { ...PUBLISHED_PUBLIC, ...notTaken, departmentId },
        select: catalogCourseSelect,
        orderBy: { publishedAt: 'desc' },
        take: limit,
      })
    : [];
  if (fromArea.length >= limit) return fromArea;

  const rest = await prisma.course.findMany({
    where: { ...PUBLISHED_PUBLIC, ...notTaken, id: { notIn: fromArea.map((course) => course.id) } },
    select: catalogCourseSelect,
    orderBy: { publishedAt: 'desc' },
    take: limit - fromArea.length,
  });
  return [...fromArea, ...rest];
}

export function findMostPopularCourses(limit) {
  return prisma.course.findMany({
    where: PUBLISHED_PUBLIC,
    select: catalogCourseSelect,
    orderBy: { enrollments: { _count: 'desc' } },
    take: limit,
  });
}

// Sin filtro de estado ni visibilidad: el service decide quien puede verlo
// (publicado para todos —oculto incluido, con el enlace—, borrador solo
// para su dueño o un admin).
export function findCourseDetailBySlug(slug) {
  return prisma.course.findUnique({
    where: { slug },
    include: {
      category: true,
      department: true,
      instructor: { select: { id: true, nombre: true, avatarUrl: true } },
      finalExam: { select: { id: true } },
      requiredRank: { select: { title: true, order: true } },
      _count: { select: { enrollments: true } },
      modules: {
        select: { lessons: { select: { durationSeconds: true, transcript: true } } },
      },
    },
  });
}

// Lecciones del curso en orden de temario, con su path publico.
export async function findLessonPaths(courseId) {
  const modules = await prisma.module.findMany({
    where: { courseId },
    orderBy: { order: 'asc' },
    select: {
      slug: true,
      lessons: { orderBy: { order: 'asc' }, select: { id: true, slug: true } },
    },
  });
  return modules.flatMap((moduleItem) =>
    moduleItem.lessons.map((lesson) => ({ id: lesson.id, path: `${moduleItem.slug}/${lesson.slug}` })),
  );
}

// Lo minimo para decidir acceso (ensureCourseAccess) y emitir certificado.
export function findCourseForAccessBySlug(slug) {
  return prisma.course.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      title: true,
      instructorId: true,
      requiredRank: { select: { order: true, title: true } },
      status: true,
      instructor: { select: { nombre: true } },
    },
  });
}

export function findCourseModulesBySlug(slug) {
  return prisma.course.findUnique({
    where: { slug },
    select: {
      id: true,
      status: true,
      instructorId: true,
      modules: {
        orderBy: { order: 'asc' },
        select: {
          id: true,
          title: true,
          order: true,
          lessons: {
            orderBy: { order: 'asc' },
            select: {
              id: true,
              title: true,
              type: true,
              order: true,
              durationSeconds: true,
            },
          },
        },
      },
    },
  });
}
