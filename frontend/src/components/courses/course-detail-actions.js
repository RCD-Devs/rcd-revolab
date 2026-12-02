"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./course-detail-panel.module.css";

// Acciones de la ficha segun quien mira: sin sesion, vista previa
// (dueño/admin), no inscrito, inscrito (continuar, examen, certificado).
export default function CourseDetailActions({ course }) {
  const router = useRouter();
  const [isEnrolling, setIsEnrolling] = useState(false);
  const [error, setError] = useState("");
  const viewer = course.viewer;
  const lessonUrl = (path) => (path ? `/cursos/${course.id}/${path}` : `/cursos/${course.id}`);
  const examUrl = `/cursos/${course.id}/examen`;

  async function handleEnroll() {
    setIsEnrolling(true);
    setError("");
    try {
      const response = await fetch(`/api/courses/${course.id}/enrollment`, { method: "POST" });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data.error ?? "No pudimos inscribirte. Intenta de nuevo.");
        return;
      }
      router.push(lessonUrl(viewer?.nextLessonPath ?? course.firstLessonPath));
      router.refresh();
    } finally {
      setIsEnrolling(false);
    }
  }

  if (!viewer) {
    return (
      <Link href={`/login?callbackUrl=/cursos/${course.id}`} className={styles.ctaButton}>
        Inicia sesión para inscribirte
      </Link>
    );
  }

  const canStudy = viewer.privileged || viewer.isEnrolled;

  if (!canStudy) {
    return (
      <>
        <button
          type="button"
          className={styles.ctaButton}
          onClick={handleEnroll}
          disabled={isEnrolling || course.lessonCount === 0}
        >
          {isEnrolling
            ? "Inscribiendo..."
            : viewer.enrollmentStatus === "DROPPED"
              ? "Volver a inscribirme"
              : "Inscribirme"}
        </button>
        {error && <p className={styles.actionError}>{error}</p>}
      </>
    );
  }

  const primaryLabel = viewer.privileged
    ? "Vista previa del curso"
    : viewer.progress === 0
      ? "Comenzar curso"
      : viewer.allLessonsDone
        ? "Repasar curso"
        : `Continuar curso (${viewer.progress}%)`;
  const examUnlocked = viewer.privileged || viewer.allLessonsDone;

  return (
    <>
      <Link href={lessonUrl(viewer.nextLessonPath)} className={styles.ctaButton}>
        {primaryLabel}
        <Image src="/icons/course-play.svg" alt="" width={16} height={16} />
      </Link>

      {course.hasFinalExam &&
        (examUnlocked ? (
          <Link href={examUrl} className={styles.examCtaButton}>
            <Image src="/icons/exam-medal.svg" alt="" width={20} height={20} />
            Rendir examen final
          </Link>
        ) : (
          <span className={`${styles.examCtaButton} ${styles.examCtaLocked}`} aria-disabled="true">
            <Image src="/icons/course-lock.svg" alt="" width={16} height={16} />
            Examen final: completa todas las lecciones
          </span>
        ))}

      {viewer.certificateId && (
        <Link href={`/cursos/${course.id}/examen/certificado`} className={styles.examCtaButton}>
          <Image src="/icons/course-certificate.svg" alt="" width={20} height={20} />
          Ver mi certificado
        </Link>
      )}
    </>
  );
}
