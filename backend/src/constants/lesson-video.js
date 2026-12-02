// Módulo sin dependencias (no toca Prisma ni AWS SDK) para poder importarlo
// tanto desde el backend como desde componentes cliente del frontend.
// 1 GB: el video sube directo navegador -> R2 con un PUT prefirmado (R2 acepta
// hasta 5 GB por PUT) y R2 no cobra por reproducirlo (sin costo de egress).
// ponytail: sin subida multipart/reanudable; agregarla si se suben videos > 1 GB.
export const MAX_LESSON_VIDEO_BYTES = 1024 * 1024 * 1024;
