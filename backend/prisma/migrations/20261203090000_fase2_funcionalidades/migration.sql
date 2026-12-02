-- Fase 2: revision y archivo de cursos, rangos automaticos y cursos
-- exclusivos por rango, certificados revocables, notificaciones por persona,
-- Q&A por leccion, valoraciones y rutas de aprendizaje.

-- 1) Curso archivado (fuera del catalogo; los inscritos conservan acceso).
ALTER TYPE "CourseStatus" ADD VALUE 'ARCHIVED';

-- 2) Motivo del rechazo en revision.
ALTER TABLE "Course" ADD COLUMN "reviewNote" TEXT;

-- 3) Rangos automaticos: cursos completados necesarios para cada rango.
ALTER TABLE "Rank" ADD COLUMN "minCompletedCourses" INTEGER NOT NULL DEFAULT 0;
UPDATE "Rank" SET "minCompletedCourses" = CASE "key"
  WHEN 'cadete' THEN 0
  WHEN 'tripulante' THEN 1
  WHEN 'especialista' THEN 3
  WHEN 'piloto' THEN 5
  WHEN 'comandante' THEN 8
  WHEN 'arquitecta' THEN 12
  WHEN 'exploradora' THEN 16
  ELSE "order" * 2
END;

-- Cada persona sube al rango que ya le corresponde (nunca se baja).
WITH computed AS (
  SELECT u."id" AS user_id,
    (SELECT r."id" FROM "Rank" r
      WHERE r."minCompletedCourses" <= (
        SELECT count(*) FROM "Enrollment" e
        WHERE e."userId" = u."id" AND e."status" = 'COMPLETED')
      ORDER BY r."order" DESC LIMIT 1) AS rank_id
  FROM "User" u
)
UPDATE "User" u SET "rankId" = c.rank_id
FROM computed c
JOIN "Rank" nr ON nr."id" = c.rank_id
WHERE c.user_id = u."id"
  AND nr."order" > COALESCE((SELECT cr."order" FROM "Rank" cr WHERE cr."id" = u."rankId"), -1);

-- 4) Curso exclusivo por rango (reemplaza el enum NONE/RANK_SPECIALIST).
ALTER TABLE "Course" ADD COLUMN "requiredRankId" TEXT;
UPDATE "Course" SET "requiredRankId" = (SELECT "id" FROM "Rank" WHERE "key" = 'especialista')
WHERE "enrollmentRequirement" = 'RANK_SPECIALIST';
ALTER TABLE "Course" DROP COLUMN "enrollmentRequirement";
DROP TYPE "EnrollmentRequirement";
ALTER TABLE "Course" ADD CONSTRAINT "Course_requiredRankId_fkey" FOREIGN KEY ("requiredRankId") REFERENCES "Rank"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 5) Certificados revocables.
ALTER TABLE "Certificate" ADD COLUMN "revokedAt" TIMESTAMP(3),
ADD COLUMN "revokedReason" TEXT;

-- 6) Notificaciones siempre por persona: los avisos "para todos" (userId
--    null) compartian el "leida". Se copian a cada usuario activo.
ALTER TABLE "Notification" DROP CONSTRAINT "Notification_userId_fkey";
ALTER TABLE "Notification" ADD COLUMN "link" TEXT;
INSERT INTO "Notification" ("id", "userId", "title", "description", "type", "isRead", "createdAt")
SELECT gen_random_uuid()::text, u."id", n."title", n."description", n."type", false, n."createdAt"
FROM "Notification" n CROSS JOIN "User" u
WHERE n."userId" IS NULL AND u."isActive";
DELETE FROM "Notification" WHERE "userId" IS NULL;
ALTER TABLE "Notification" ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

-- 7) Q&A por leccion: preguntas (lessonId) y respuestas (parentId).
ALTER TABLE "Comment" ADD COLUMN "lessonId" TEXT,
ADD COLUMN "parentId" TEXT;
CREATE INDEX "Comment_lessonId_idx" ON "Comment"("lessonId");
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Comment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 8) Valoraciones de curso (1 a 5).
CREATE TABLE "CourseRating" (
    "userId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "stars" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseRating_pkey" PRIMARY KEY ("userId","courseId"),
    CONSTRAINT "CourseRating_stars_check" CHECK ("stars" BETWEEN 1 AND 5)
);
ALTER TABLE "CourseRating" ADD CONSTRAINT "CourseRating_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CourseRating" ADD CONSTRAINT "CourseRating_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 9) Rutas de aprendizaje.
CREATE TABLE "LearningPath" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LearningPath_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "LearningPath_slug_key" ON "LearningPath"("slug");
ALTER TABLE "LearningPath" ADD CONSTRAINT "LearningPath_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "LearningPathCourse" (
    "pathId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,

    CONSTRAINT "LearningPathCourse_pkey" PRIMARY KEY ("pathId","courseId")
);
ALTER TABLE "LearningPathCourse" ADD CONSTRAINT "LearningPathCourse_pathId_fkey" FOREIGN KEY ("pathId") REFERENCES "LearningPath"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LearningPathCourse" ADD CONSTRAINT "LearningPathCourse_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
