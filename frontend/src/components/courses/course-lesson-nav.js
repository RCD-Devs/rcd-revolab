import Link from "next/link";
import styles from "./course-lesson-nav.module.css";

// En la ultima leccion, "Siguiente" pasa a ser el examen final (si existe y
// ya esta desbloqueado).
export default function CourseLessonNav({ courseId, previousLesson, nextLesson, exam }) {
  return (
    <nav className={styles.nav} aria-label="Navegación entre lecciones">
      {previousLesson ? (
        <Link
          href={`/cursos/${courseId}/${previousLesson.path}`}
          className={styles.navButton}
        >
          <span className={`${styles.icon} ${styles.iconPrev}`} aria-hidden="true" />
          <span>Anterior</span>
        </Link>
      ) : (
        <span className={`${styles.navButton} ${styles.navButtonDisabled}`} aria-disabled="true">
          <span className={`${styles.icon} ${styles.iconPrev}`} aria-hidden="true" />
          <span>Anterior</span>
        </span>
      )}

      {nextLesson ? (
        <Link
          href={`/cursos/${courseId}/${nextLesson.path}`}
          className={`${styles.navButton} ${styles.navButtonNext}`}
        >
          <span>Siguiente lección</span>
          <span className={`${styles.icon} ${styles.iconNext}`} aria-hidden="true" />
        </Link>
      ) : exam && !exam.locked ? (
        <Link
          href={`/cursos/${courseId}/examen`}
          className={`${styles.navButton} ${styles.navButtonNext}`}
        >
          <span>Ir al examen final</span>
          <span className={`${styles.icon} ${styles.iconNext}`} aria-hidden="true" />
        </Link>
      ) : (
        <span
          className={`${styles.navButton} ${styles.navButtonNext} ${styles.navButtonDisabled}`}
          aria-disabled="true"
          title={exam ? "Completa todas las lecciones para rendir el examen final" : undefined}
        >
          <span>{exam ? "Examen final bloqueado" : "Fin del curso"}</span>
          <span className={`${styles.icon} ${styles.iconNext}`} aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
