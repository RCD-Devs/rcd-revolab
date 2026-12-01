import Image from "next/image";
import Link from "next/link";
import styles from "./course-lesson-sidebar.module.css";

// Temario completo (todos los modulos, no solo el actual) con el avance real
// por leccion, y el examen final al final si el curso lo tiene.
export default function CourseLessonSidebar({ courseId, modules, exam, currentLessonId, progress }) {
  return (
    <aside className={styles.sidebar}>
      <div className={styles.progressSection}>
        <div className={styles.progressHeader}>
          <span className={styles.progressLabel}>Progreso del curso</span>
          <span className={styles.progressValue}>{progress}%</span>
        </div>
        <div className={styles.progressBar}>
          <div className={styles.progressFill} style={{ width: `${progress}%` }} />
        </div>
      </div>

      {modules.map((moduleItem) => (
        <div key={moduleItem.id} className={styles.module}>
          <h3 className={styles.moduleTitle}>{moduleItem.title}</h3>

          <ul className={styles.lessonList}>
            {moduleItem.lessons.map((lesson) => {
              const isActive = lesson.id === currentLessonId;
              return (
                <li key={lesson.id}>
                  <Link
                    href={`/cursos/${courseId}/${lesson.path}`}
                    className={`${styles.lessonItem} ${isActive ? styles.lessonItemActive : ""}`}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <Image
                      src={
                        isActive || lesson.completed
                          ? "/icons/lesson-active.svg"
                          : "/icons/lesson-pending.svg"
                      }
                      alt={lesson.completed ? "Completada" : ""}
                      width={20}
                      height={20}
                    />
                    <div className={styles.lessonInfo}>
                      <span className={styles.lessonTitle}>{lesson.title}</span>
                      <span className={styles.lessonDuration}>
                        {lesson.type === "QUIZ" ? "Quiz" : lesson.type === "TEXT" ? "Lectura" : lesson.duration}
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      {exam &&
        (exam.locked ? (
          <div className={styles.exam} title="Completa todas las lecciones para rendirlo">
            <span className={styles.examInfo}>
              <Image src="/icons/exam-medal.svg" alt="" width={20} height={20} />
              <span className={styles.examTitle}>{exam.title}</span>
            </span>
            <Image
              src="/icons/course-lock.svg"
              alt="Bloqueado"
              width={16}
              height={16}
              className={styles.examLock}
            />
          </div>
        ) : (
          <Link href={`/cursos/${courseId}/examen`} className={styles.exam}>
            <span className={styles.examInfo}>
              <Image src="/icons/exam-medal.svg" alt="" width={20} height={20} />
              <span className={styles.examTitle}>{exam.title}</span>
            </span>
            <Image
              src="/icons/chevron-right.svg"
              alt=""
              width={16}
              height={16}
              className={styles.examChevron}
            />
          </Link>
        ))}
    </aside>
  );
}
