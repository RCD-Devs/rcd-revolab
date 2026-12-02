// Chequeos minimos de entrada para los PATCH/POST: antes un tipo o largo
// inesperado llegaba a Prisma y terminaba en 500.
export function isText(value, maxLength, { min = 0 } = {}) {
  return typeof value === 'string' && value.trim().length >= min && value.length <= maxLength;
}

export function isTextList(value, maxItems, maxLength) {
  return Array.isArray(value) && value.length <= maxItems && value.every((item) => isText(item, maxLength));
}

// FK a una fila inexistente (ej. categoryId/departmentId que no existe).
export function isForeignKeyError(error) {
  return error?.code === 'P2003';
}
