// Fábrica de storage: expone siempre el mismo contrato
// { upload(key, buffer, contentType?), getSignedUrl(key, options?),
//   getUploadUrl(key, contentType?, options?), exists(key), remove(key),
//   keyFromUrl(url) }
// sin importar el proveedor activo. Cambiar STORAGE_PROVIDER en el .env
// alterna entre local y R2 sin tocar los endpoints que lo consumen.
import * as localStorage from './local-storage.js';
import * as r2Storage from './r2-storage.js';

export function getStorageProvider() {
  const provider = process.env.STORAGE_PROVIDER;
  if (provider === 'r2') return r2Storage;
  if (provider === 'local' || process.env.NODE_ENV !== 'production') return localStorage;
  // En produccion caer silenciosamente a "local" escribia al filesystem de
  // la funcion serverless (se pierde) y activaba rutas de dev. Mejor fallar.
  throw new Error('STORAGE_PROVIDER debe ser "r2" o "local" en producción');
}
