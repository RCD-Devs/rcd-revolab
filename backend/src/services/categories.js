import { slugify } from '../validations/slug.js';
import * as categoryRepository from '../repositories/category-repository.js';

// "id" es el slug (asi lo esperan los filtros publicos que arman
// /cursos?category=<slug>, ver courses-page-content.js y
// header-courses-menu.js). categoryId es el id real de la tabla, el que
// necesita Course.categoryId para la relacion — lo usa el editor de curso.
export async function listCategories() {
  const categories = await categoryRepository.findAllCategories();
  return categories.map((category) => ({
    id: category.slug,
    categoryId: category.id,
    label: category.label,
  }));
}

export async function listDepartments() {
  const departments = await categoryRepository.findAllDepartments();
  return departments.map((department) => ({ id: department.id, label: department.label }));
}

// --- Administracion (solo ADMIN) ---------------------------------------
// kind: 'categories' | 'departments'. El slug se genera una vez al crear y
// no cambia al renombrar (lo usan los filtros /cursos?category=<slug>).
const CATALOG_MODELS = { categories: 'category', departments: 'department' };

function catalogModel(kind) {
  return CATALOG_MODELS[kind] ?? null;
}

function cleanLabel(label) {
  return typeof label === 'string' && label.trim().length > 0 && label.trim().length <= 80
    ? label.trim()
    : null;
}

export async function listCatalogForAdmin(kind) {
  const model = catalogModel(kind);
  if (!model) return null;
  const items = await categoryRepository.findCatalogItemsWithUsage(model);
  return items.map((item) => ({
    id: item.id,
    slug: item.slug,
    label: item.label,
    courses: item._count.courses,
    users: item._count.users ?? 0,
  }));
}

export async function createCatalogItem(kind, { label } = {}) {
  const model = catalogModel(kind);
  if (!model) return null;
  const clean = cleanLabel(label);
  if (!clean) return { error: 'El nombre es obligatorio (hasta 80 caracteres).' };
  const slug = slugify(clean);
  if (!slug) return { error: 'El nombre debe tener letras o números.' };
  try {
    const item = await categoryRepository.createCatalogItem(model, { slug, label: clean });
    return { item: { id: item.id, slug: item.slug, label: item.label, courses: 0, users: 0 } };
  } catch (error) {
    if (error.code === 'P2002') return { error: 'Ya existe uno con ese nombre.', status: 409 };
    throw error;
  }
}

export async function renameCatalogItem(kind, id, { label } = {}) {
  const model = catalogModel(kind);
  if (!model) return null;
  const clean = cleanLabel(label);
  if (!clean) return { error: 'El nombre es obligatorio (hasta 80 caracteres).' };
  try {
    const item = await categoryRepository.updateCatalogItem(model, id, { label: clean });
    return { item: { id: item.id, slug: item.slug, label: item.label } };
  } catch (error) {
    if (error.code === 'P2025') return null;
    throw error;
  }
}

// Solo si nada la usa: la FK es ON DELETE SET NULL y borrar dejaria cursos
// o personas sin clasificar en silencio.
export async function deleteCatalogItem(kind, id) {
  const model = catalogModel(kind);
  if (!model) return null;
  const items = await categoryRepository.findCatalogItemsWithUsage(model);
  const item = items.find((entry) => entry.id === id);
  if (!item) return null;
  if (item._count.courses > 0 || (item._count.users ?? 0) > 0) {
    return { error: 'Está en uso por cursos o personas: reasígnalos antes de eliminarla.', status: 409 };
  }
  await categoryRepository.deleteCatalogItem(model, id);
  return { deleted: true };
}
