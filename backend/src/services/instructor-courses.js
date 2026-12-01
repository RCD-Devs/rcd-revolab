import * as instructorCourseRepository from '../repositories/instructor-course-repository.js';
import * as lessonRepository from '../repositories/lesson-repository.js';
import * as quizRepository from '../repositories/quiz-repository.js';
import { getStorageProvider } from '../integrations/storage/storage-provider.js';
import { slugify } from '../validations/slug.js';
import { isText, isTextList, isForeignKeyError } from '../validations/fields.js';

function mapCourseSummary(course) {
  return {
    id: course.slug,
    title: course.title,
    status: course.status,
    coverImageUrl: course.coverImageUrl,
    students: course._count.enrollments,
  };
}

// Un ADMIN puede operar sobre el curso de cualquier instructor; un
// INSTRUCTOR solo sobre los propios. Centraliza esa resolucion aqui
// para que cada operacion de este servicio respete el mismo control.
function resolveCourse(slug, actorId, isAdmin) {
  if (isAdmin) return instructorCourseRepository.findCourseBySlugAny(slug);
  return instructorCourseRepository.findCourseBySlugForInstructor(slug, actorId);
}

function resolveCourseDetail(slug, actorId, isAdmin) {
  if (isAdmin) return instructorCourseRepository.findCourseDetailAny(slug);
  return instructorCourseRepository.findCourseDetailForInstructor(slug, actorId);
}

function resolveLesson(lessonId, actorId, isAdmin) {
  if (isAdmin) return instructorCourseRepository.findLessonAny(lessonId);
  return instructorCourseRepository.findLessonForInstructor(lessonId, actorId);
}

export async function listInstructorCourses(instructorId) {
  const courses = await instructorCourseRepository.findCoursesByInstructor(instructorId);
  return courses.map(mapCourseSummary);
}

export async function getCourseForEdit(slug, actorId, isAdmin = false) {
  const course = await resolveCourseDetail(slug, actorId, isAdmin);
  if (!course) return null;

  return {
    id: course.slug,
    title: course.title,
    description: course.description,
    status: course.status,
    coverImageUrl: course.coverImageUrl,
    visibility: course.visibility,
    enrollmentRequirement: course.enrollmentRequirement,
    autoCertificate: course.autoCertificate,
    departmentId: course.departmentId,
    department: course.department?.label ?? null,
    categoryId: course.categoryId,
    category: course.category?.label ?? null,
    level: course.level,
    about: course.about ?? [],
    learningOutcomes: course.learningOutcomes ?? [],
    tools: course.tools ?? [],
    modules: await Promise.all(
      course.modules.map(async (moduleItem) => ({
        id: moduleItem.id,
        title: moduleItem.title,
        lessons: await Promise.all(moduleItem.lessons.map((lesson) => mapLessonForEdit(lesson))),
      })),
    ),
  };
}

// Quien esta inscrito en el curso y su avance real: progreso, estado, y el
// resultado del examen final si el curso tiene uno (se toma el intento mas
// reciente por usuario). Es lo que ve el instructor dueño o un admin al
// entrar a /instructor/cursos/[id]/estudiantes.
export async function getCourseStudents(slug, actorId, isAdmin = false) {
  const course = await resolveCourse(slug, actorId, isAdmin);
  if (!course) return null;

  const [enrollments, finalExamId] = await Promise.all([
    instructorCourseRepository.findEnrollmentsForCourse(course.id),
    lessonRepository.findCourseFinalExamId(course.id),
  ]);

  const latestAttemptByUser = new Map();
  if (finalExamId && enrollments.length > 0) {
    const attempts = await quizRepository.findAttemptsForQuiz(
      finalExamId,
      enrollments.map((enrollment) => enrollment.userId),
    );
    // attempts viene ordenado por createdAt desc: el primero que se ve
    // por userId es el mas reciente.
    for (const attempt of attempts) {
      if (!latestAttemptByUser.has(attempt.userId)) {
        latestAttemptByUser.set(attempt.userId, attempt);
      }
    }
  }

  return {
    course: { id: course.slug, title: course.title },
    hasFinalExam: Boolean(finalExamId),
    students: enrollments.map((enrollment) => {
      const attempt = latestAttemptByUser.get(enrollment.userId);
      return {
        userId: enrollment.userId,
        name: enrollment.user.nombre,
        email: enrollment.user.email,
        status: enrollment.status,
        progressPercent: enrollment.progressPercent,
        enrolledAt: enrollment.enrolledAt,
        completedAt: enrollment.completedAt,
        examResult: attempt ? { score: attempt.score, passed: attempt.passed } : null,
      };
    }),
  };
}

async function mapLessonForEdit(lesson) {
  return {
    id: lesson.id,
    title: lesson.title,
    type: lesson.type,
    content: lesson.content,
    transcript: lesson.transcript ?? [],
    videoUrl: lesson.videoKey ? await getStorageProvider().getPublicUrl(lesson.videoKey) : null,
    materials: (lesson.materials ?? []).map((material) => ({
      id: material.id,
      fileName: material.fileName,
      fileUrl: material.fileUrl,
      fileType: material.fileType,
    })),
  };
}

async function generateUniqueSlug(title) {
  const base = slugify(title) || 'curso';
  let slug = base;
  let suffix = 2;

  while (await instructorCourseRepository.findCourseBySlug(slug)) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }

  return slug;
}

export async function createDraftCourse(instructorId, { title, description }) {
  const slug = await generateUniqueSlug(title || 'nuevo-curso');

  const course = await instructorCourseRepository.createDraftCourse({
    slug,
    title: title || 'Nuevo curso',
    description: description || '',
    instructorId,
  });

  return { id: course.slug, status: course.status };
}

const EDITABLE_FIELDS = [
  'title',
  'description',
  'level',
  'durationLabel',
  'videoHoursLabel',
  'visibility',
  'enrollmentRequirement',
  'autoCertificate',
  'about',
  'learningOutcomes',
  'tools',
  'categoryId',
  'departmentId',
];

const optionalLabel = (value) => value === null || isText(value, 100);
const optionalId = (value) => value === null || value === '' || isText(value, 64);
const COURSE_FIELD_CHECKS = {
  title: (value) => isText(value, 200, { min: 1 }),
  description: (value) => isText(value, 5000),
  level: optionalLabel,
  durationLabel: optionalLabel,
  videoHoursLabel: optionalLabel,
  visibility: (value) => ['PUBLIC', 'HIDDEN'].includes(value),
  enrollmentRequirement: (value) => ['NONE', 'RANK_SPECIALIST'].includes(value),
  autoCertificate: (value) => typeof value === 'boolean',
  about: (value) => isTextList(value, 50, 2000),
  learningOutcomes: (value) => isTextList(value, 50, 500),
  tools: (value) =>
    Array.isArray(value) &&
    value.length <= 50 &&
    value.every((tool) => tool && isText(tool.name, 100) && (tool.emoji == null || isText(tool.emoji, 16))),
  categoryId: optionalId,
  departmentId: optionalId,
};

export async function updateCourseBasics(slug, actorId, payload, isAdmin = false) {
  const course = await resolveCourse(slug, actorId, isAdmin);
  if (!course) return null;

  const data = {};
  for (const field of EDITABLE_FIELDS) {
    if (payload?.[field] === undefined) continue;
    if (!COURSE_FIELD_CHECKS[field](payload[field])) {
      return { error: `Valor inválido para "${field}".` };
    }
    // "" en un select de categoria/area significa "sin asignar".
    data[field] = payload[field] === '' ? null : payload[field];
  }

  try {
    const updated = await instructorCourseRepository.updateCourse(course.id, data);
    return { id: updated.slug, status: updated.status };
  } catch (error) {
    if (isForeignKeyError(error)) return { error: 'La categoría o el área no existe.' };
    throw error;
  }
}

export async function publishCourse(slug, actorId, isAdmin = false) {
  const course = await resolveCourse(slug, actorId, isAdmin);
  if (!course) return null;

  const updated = await instructorCourseRepository.publishCourse(course.id);
  return { id: updated.slug, status: updated.status, publishedAt: updated.publishedAt };
}

export async function unpublishCourse(slug, actorId, isAdmin = false) {
  const course = await resolveCourse(slug, actorId, isAdmin);
  if (!course) return null;

  const updated = await instructorCourseRepository.updateCourse(course.id, {
    status: 'DRAFT',
    publishedAt: null,
  });
  return { id: updated.slug, status: updated.status };
}

export async function deleteCourse(slug, actorId, isAdmin = false) {
  const course = await resolveCourse(slug, actorId, isAdmin);
  if (!course) return null;

  try {
    await instructorCourseRepository.deleteCourse(course.id);
    return { id: slug, deleted: true };
  } catch (error) {
    if (error.code === 'P2003' || error.code === 'P2014') {
      return {
        id: slug,
        deleted: false,
        error:
          'No se puede eliminar: hay estudiantes inscritos o certificados emitidos. Despublícalo en su lugar.',
      };
    }
    throw error;
  }
}

export async function uploadCourseCover(slug, actorId, buffer, contentType, isAdmin = false) {
  const course = await resolveCourse(slug, actorId, isAdmin);
  if (!course) return null;

  const storage = getStorageProvider();
  const key = `courses/${slug}/cover-${Date.now()}`;
  await storage.upload(key, buffer, contentType);
  const url = await storage.getPublicUrl(key);

  const updated = await instructorCourseRepository.updateCourse(course.id, {
    coverImageUrl: url,
  });

  return { id: updated.slug, coverImageUrl: updated.coverImageUrl };
}

// Slug estable para la URL publica: se deriva de la posicion al momento de
// crear el modulo/leccion y no se vuelve a tocar despues (ver comentario en
// schema.prisma). El loop de sufijo es solo defensivo, por si "order" tuviera
// huecos o duplicados de un borrado previo.
async function generateModuleSlug(courseId, order) {
  const base = `modulo-${order + 1}`;
  let candidate = base;
  let suffix = 2;
  while (await instructorCourseRepository.findModuleBySlug(courseId, candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

async function generateLessonSlug(moduleId, order) {
  const base = `leccion-${order + 1}`;
  let candidate = base;
  let suffix = 2;
  while (await instructorCourseRepository.findLessonBySlug(moduleId, candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

export async function addModule(slug, actorId, { title }, isAdmin = false) {
  const course = await resolveCourse(slug, actorId, isAdmin);
  if (!course) return null;

  const order = await instructorCourseRepository.countModules(course.id);
  const moduleSlug = await generateModuleSlug(course.id, order);
  const module_ = await instructorCourseRepository.createModule(course.id, {
    title: title || `Módulo ${order + 1}`,
    slug: moduleSlug,
    order,
  });

  return { id: module_.id, title: module_.title, order: module_.order };
}

// Best-effort: si storage.remove() falla (red, permisos), no bloquea el
// borrado del registro en BD - el archivo queda huerfano en el bucket en
// vez de dejar la lección/módulo atascados sin poder borrarse.
async function safeRemoveByUrl(storage, url) {
  const key = storage.keyFromUrl(url);
  if (!key) return;
  try {
    await storage.remove(key);
  } catch {
    // silencioso a propósito, ver comentario arriba.
  }
}

export async function removeModule(slug, moduleId, actorId, isAdmin = false) {
  const course = await resolveCourse(slug, actorId, isAdmin);
  if (!course) return null;

  const moduleWithAssets = await instructorCourseRepository.findModuleWithAssets(
    moduleId,
    course.id,
  );
  if (!moduleWithAssets) return null;

  const storage = getStorageProvider();
  for (const lesson of moduleWithAssets.lessons) {
    if (lesson.videoKey) await safeRemoveByUrl(storage, await storage.getPublicUrl(lesson.videoKey));
    for (const material of lesson.materials) {
      await safeRemoveByUrl(storage, material.fileUrl);
    }
  }

  const result = await instructorCourseRepository.deleteModule(moduleId, course.id);
  return { deleted: result.count > 0 };
}

const REORDER_DIRECTIONS = new Set(['up', 'down']);

// Intercambia el "order" del modulo/leccion con el de su vecino inmediato.
// No hay drag-and-drop: son solo botones subir/bajar, asi que alcanza con
// mover contra el vecino en vez de reescribir todos los "order" de la lista.
function swapTarget(items, id, direction) {
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) return null;
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= items.length) return null;
  return [items[index], items[targetIndex]];
}

export async function reorderModule(slug, moduleId, actorId, direction, isAdmin = false) {
  if (!REORDER_DIRECTIONS.has(direction)) return null;
  const course = await resolveCourse(slug, actorId, isAdmin);
  if (!course) return null;

  const modules = await instructorCourseRepository.findModulesForReorder(course.id);
  const pair = swapTarget(modules, moduleId, direction);
  if (!pair) return { moved: false };

  const [current, target] = pair;
  await Promise.all([
    instructorCourseRepository.updateModuleOrder(current.id, target.order),
    instructorCourseRepository.updateModuleOrder(target.id, current.order),
  ]);
  return { moved: true };
}

const LESSON_TYPES = ['VIDEO', 'DOCUMENT', 'QUIZ', 'TOOLS'];

export async function addLesson(slug, moduleId, actorId, { title, type }, isAdmin = false) {
  if (type !== undefined && !LESSON_TYPES.includes(type)) return { error: 'Tipo de lección inválido.' };
  if (title !== undefined && !isText(title, 200)) return { error: 'Título inválido.' };

  const course = await resolveCourse(slug, actorId, isAdmin);
  if (!course) return null;

  const moduleRecord = await instructorCourseRepository.findModuleForCourse(
    moduleId,
    course.id,
  );
  if (!moduleRecord) return null;

  const order = await instructorCourseRepository.countLessons(moduleId);
  const lessonSlug = await generateLessonSlug(moduleId, order);
  const lesson = await instructorCourseRepository.createLesson(moduleId, {
    title: title || `Lección ${order + 1}`,
    slug: lessonSlug,
    type: type || 'VIDEO',
    order,
  });

  return { id: lesson.id, title: lesson.title, type: lesson.type, order: lesson.order };
}

export async function reorderLesson(lessonId, actorId, direction, isAdmin = false) {
  if (!REORDER_DIRECTIONS.has(direction)) return null;
  const lesson = await resolveLesson(lessonId, actorId, isAdmin);
  if (!lesson) return null;

  const lessons = await instructorCourseRepository.findLessonsForReorder(lesson.moduleId);
  const pair = swapTarget(lessons, lessonId, direction);
  if (!pair) return { moved: false };

  const [current, target] = pair;
  await Promise.all([
    instructorCourseRepository.updateLessonOrder(current.id, target.order),
    instructorCourseRepository.updateLessonOrder(target.id, current.order),
  ]);
  return { moved: true };
}

// El video no pasa por esta función serverless: el navegador lo sube
// directo al storage con la URL que devuelve esto (ver getUploadUrl en el
// contrato de storage-provider). Evita el límite de 4.5 MB que Vercel le
// impone al body de una función.
function lessonVideoKey(lessonId) {
  return `lessons/${lessonId}/video-${Date.now()}`;
}

export async function createLessonVideoUploadUrl(
  lessonId,
  actorId,
  contentType,
  size,
  isAdmin = false,
) {
  const lesson = await resolveLesson(lessonId, actorId, isAdmin);
  if (!lesson) return null;

  const storage = getStorageProvider();
  const key = lessonVideoKey(lessonId);
  const uploadUrl = await storage.getUploadUrl(key, contentType, { contentLength: size });
  return { key, uploadUrl };
}

// Se llama después de que el navegador terminó el PUT directo al storage,
// para recién ahí guardar la key en la lección. Verifica que el objeto
// exista de verdad antes de guardarlo, para no dejar una key "fantasma" si
// el PUT directo falló pero el frontend igual llegó a confirmar.
export async function confirmLessonVideoUpload(
  lessonId,
  actorId,
  key,
  durationSeconds,
  isAdmin = false,
) {
  const lesson = await resolveLesson(lessonId, actorId, isAdmin);
  if (!lesson) return null;

  if (!key.startsWith(`lessons/${lessonId}/video-`)) {
    return { error: 'INVALID_KEY' };
  }

  const storage = getStorageProvider();
  if (!(await storage.exists(key))) {
    return { error: 'NOT_UPLOADED' };
  }

  // El navegador mide la duracion leyendo los metadatos del archivo local
  // (ver readVideoDuration en instructor-lesson-editor-modal.js); si por lo
  // que sea no llega o no es un numero, se guarda como null en vez de
  // asumir 0 (0 se sumaria como "sin duracion" en el total del curso).
  const safeDuration = Number.isFinite(durationSeconds) ? Math.round(durationSeconds) : null;

  const updated = await instructorCourseRepository.updateLessonVideoKey(lessonId, key, safeDuration);
  return { id: updated.id, videoUrl: await storage.getPublicUrl(key) };
}

export async function updateLesson(
  lessonId,
  actorId,
  { title, content, transcript },
  isAdmin = false,
) {
  if (title !== undefined && !isText(title, 200, { min: 1 })) return { error: 'Título inválido.' };
  if (content !== undefined && content !== null && !isText(content, 100000)) {
    return { error: 'Contenido inválido.' };
  }
  if (transcript !== undefined && !isTextList(transcript, 500, 5000)) {
    return { error: 'Transcripción inválida.' };
  }

  const lesson = await resolveLesson(lessonId, actorId, isAdmin);
  if (!lesson) return null;

  const data = {};
  if (title !== undefined) data.title = title;
  if (content !== undefined) data.content = content;
  if (transcript !== undefined) data.transcript = transcript;

  const updated = await instructorCourseRepository.updateLesson(lessonId, data);
  return {
    id: updated.id,
    title: updated.title,
    content: updated.content,
    transcript: updated.transcript,
  };
}

export async function deleteLesson(lessonId, actorId, isAdmin = false) {
  const lesson = await instructorCourseRepository.findLessonWithAssets(
    lessonId,
    actorId,
    isAdmin,
  );
  if (!lesson) return null;

  const storage = getStorageProvider();
  if (lesson.videoKey) {
    await safeRemoveByUrl(storage, await storage.getPublicUrl(lesson.videoKey));
  }
  for (const material of lesson.materials) {
    await safeRemoveByUrl(storage, material.fileUrl);
  }

  const result = await instructorCourseRepository.deleteLesson(lessonId, lesson.moduleId);
  return { deleted: result.count > 0 };
}

export async function uploadLessonMaterial(
  lessonId,
  actorId,
  buffer,
  contentType,
  fileName,
  isAdmin = false,
) {
  const lesson = await resolveLesson(lessonId, actorId, isAdmin);
  if (!lesson) return null;

  const storage = getStorageProvider();
  const extension = fileName.includes('.') ? `.${fileName.split('.').pop()}` : '';
  const key = `lessons/${lessonId}/materials/${Date.now()}${extension}`;
  await storage.upload(key, buffer, contentType);
  const fileUrl = await storage.getPublicUrl(key);

  const material = await instructorCourseRepository.createLessonMaterial(lessonId, {
    fileName,
    fileUrl,
    fileType: contentType,
  });

  return { id: material.id, fileName: material.fileName, fileUrl: material.fileUrl, fileType: material.fileType };
}

export async function deleteLessonMaterial(materialId, lessonId, actorId, isAdmin = false) {
  const lesson = await resolveLesson(lessonId, actorId, isAdmin);
  if (!lesson) return null;

  const material = await instructorCourseRepository.findLessonMaterial(materialId, lessonId);
  if (material) {
    await safeRemoveByUrl(getStorageProvider(), material.fileUrl);
  }

  const result = await instructorCourseRepository.deleteLessonMaterial(materialId, lessonId);
  return { deleted: result.count > 0 };
}
