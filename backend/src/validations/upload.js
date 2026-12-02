// Tipos y tamaños permitidos por tipo de subida. El content-type lo declara
// el navegador y antes se guardaba tal cual en un bucket publico: se podia
// subir HTML/SVG y servirlo con apariencia "oficial". SVG queda fuera a
// proposito (puede llevar scripts).
import { MAX_LESSON_VIDEO_BYTES } from '../constants/lesson-video.js';

const MB = 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

// Avatar, portada y materiales pasan por una funcion de Vercel, que corta
// el body en 4.5 MB: por eso el tope de 4 MB.
export const UPLOAD_RULES = {
  avatar: { types: IMAGE_TYPES, maxBytes: 2 * MB },
  cover: { types: IMAGE_TYPES, maxBytes: 4 * MB },
  material: {
    types: [
      ...IMAGE_TYPES,
      'application/pdf',
      'text/plain',
      'text/csv',
      'application/zip',
      'application/msword',
      'application/vnd.ms-excel',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ],
    maxBytes: 4 * MB,
  },
  video: { types: ['video/mp4', 'video/webm', 'video/quicktime'], maxBytes: MAX_LESSON_VIDEO_BYTES },
};

// Devuelve { status, error } si no cumple, o null si esta ok.
export function checkUpload(kind, { type, size }) {
  const rule = UPLOAD_RULES[kind];
  if (!rule.types.includes(type)) {
    return { status: 415, error: 'Tipo de archivo no permitido.' };
  }
  if (!Number.isFinite(size) || size <= 0) {
    return { status: 400, error: 'El archivo está vacío.' };
  }
  if (size > rule.maxBytes) {
    return {
      status: 413,
      error: `El archivo supera el máximo permitido de ${Math.round(rule.maxBytes / MB)} MB.`,
    };
  }
  return null;
}
