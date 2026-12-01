-- Fase 1: tipos de leccion reales, certificado sin interruptor y progreso
-- calculado al leer.

-- 1) LessonType: DOCUMENT/TOOLS no tenian comportamiento; pasan a TEXT.
ALTER TYPE "LessonType" RENAME TO "LessonType_old";
CREATE TYPE "LessonType" AS ENUM ('VIDEO', 'TEXT', 'QUIZ');
ALTER TABLE "Lesson" ALTER COLUMN "type" DROP DEFAULT;
ALTER TABLE "Lesson" ALTER COLUMN "type" TYPE "LessonType" USING (
  CASE "type"::text WHEN 'DOCUMENT' THEN 'TEXT' WHEN 'TOOLS' THEN 'TEXT' ELSE "type"::text END
)::"LessonType";
ALTER TABLE "Lesson" ALTER COLUMN "type" SET DEFAULT 'VIDEO';
DROP TYPE "LessonType_old";

-- 2) El certificado se emite siempre al completar el curso. Quienes ya lo
--    completaron con el interruptor apagado reciben el suyo ahora.
INSERT INTO "Certificate" ("id", "userId", "courseId", "linkedinMessage", "issuedAt")
SELECT
  gen_random_uuid()::text,
  e."userId",
  e."courseId",
  '¡Feliz de anunciar que he completado "' || c."title" || '" en REVO Lab! 🚀 Siempre buscando expandir mis conocimientos. #Marketing #REVO #Elearning',
  COALESCE(e."completedAt", now())
FROM "Enrollment" e
JOIN "Course" c ON c."id" = e."courseId"
WHERE e."status" = 'COMPLETED'
  AND NOT EXISTS (
    SELECT 1 FROM "Certificate" x WHERE x."userId" = e."userId" AND x."courseId" = e."courseId"
  );

ALTER TABLE "Course" DROP COLUMN "autoCertificate";

-- 3) El progreso se calcula al leer (spec §6): la columna se desincronizaba
--    al agregar o borrar lecciones.
ALTER TABLE "Enrollment" DROP COLUMN "progressPercent";
