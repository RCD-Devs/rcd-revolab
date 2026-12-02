import prisma from '../config/db.js';

export function findAllCategories() {
  return prisma.category.findMany({ orderBy: { label: 'asc' } });
}

export function findAllDepartments() {
  return prisma.department.findMany({ orderBy: { label: 'asc' } });
}

// Catalogo administrable: categorias (explorar cursos) y areas (personas y
// cursos). `model` es 'category' o 'department'.
export function findCatalogItemsWithUsage(model) {
  const count =
    model === 'category'
      ? { courses: true }
      : { courses: true, users: true };
  return prisma[model].findMany({
    orderBy: { label: 'asc' },
    include: { _count: { select: count } },
  });
}

export function createCatalogItem(model, data) {
  return prisma[model].create({ data });
}

export function updateCatalogItem(model, id, data) {
  return prisma[model].update({ where: { id }, data });
}

export function deleteCatalogItem(model, id) {
  return prisma[model].delete({ where: { id } });
}
