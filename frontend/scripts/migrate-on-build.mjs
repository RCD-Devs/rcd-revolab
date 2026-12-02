// Aplica migraciones de Prisma antes del build, salvo en Preview de Vercel.
// Antes corria en todo build: un Preview de una rama con una migracion nueva
// la aplicaba a la BD que tuviera configurada (la de produccion, si Preview
// la comparte). Para migrar una BD de Preview propia: MIGRATE_ON_PREVIEW=1.
import { execSync } from 'node:child_process';

const vercelEnv = process.env.VERCEL_ENV; // undefined en builds locales
if (vercelEnv && vercelEnv !== 'production' && process.env.MIGRATE_ON_PREVIEW !== '1') {
  console.log(`[migrate-on-build] VERCEL_ENV=${vercelEnv}: se omiten migraciones.`);
  process.exit(0);
}

execSync('pnpm --filter @revolab/backend run migrate:deploy', { stdio: 'inherit' });
