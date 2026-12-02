import Image from "next/image";
import Link from "next/link";
import CourseDetailActions from "./course-detail-actions";
import styles from "./course-detail-panel.module.css";

export default function CourseDetailPanel({ course }) {
  const viewer = course.viewer;
  const canStudy = Boolean(viewer && (viewer.privileged || viewer.isEnrolled));
  const startUrl = `/cursos/${course.id}/${viewer?.nextLessonPath ?? course.firstLessonPath ?? ""}`;

  // Solo lo que el curso realmente incluye (antes eran textos fijos).
  const stats = [
    { icon: "/icons/clock.svg", label: course.videoHoursLabel },
    { icon: "/icons/course-level.svg", label: course.level },
    { icon: "/icons/book-open.svg", label: `${course.lessonCount} lecciones` },
    course.hasTranscripts && { icon: "/icons/course-transcript.svg", label: "Incluye transcripciones" },
    course.hasFinalExam && { icon: "/icons/exam-medal.svg", label: "Examen final" },
    course.lessonCount > 0 && { icon: "/icons/course-certificate.svg", label: "Certificado al finalizar" },
  ].filter((stat) => stat && stat.label);

  return (
    <aside className={styles.panel}>
      <div className={styles.preview}>
        <Image src={course.image} alt="" fill className={styles.previewImage} />
        {canStudy && course.firstLessonPath && (
          <div className={styles.previewOverlay}>
            <Link href={startUrl} className={styles.playButton} aria-label="Ir al curso">
              <Image src="/icons/course-play.svg" alt="" width={24} height={24} />
            </Link>
          </div>
        )}
      </div>

      <div className={styles.body}>
        <CourseDetailActions course={course} />

        <ul className={styles.stats}>
          {stats.map((stat) => (
            <li key={stat.label} className={styles.stat}>
              <Image src={stat.icon} alt="" width={20} height={20} />
              <span>{stat.label}</span>
            </li>
          ))}
        </ul>

        <div className={styles.certificate}>
          <div className={styles.certificateContent}>
            <span className={styles.certificateIcon}>
              <Image src="/icons/course-certificate.svg" alt="" width={20} height={20} />
            </span>
            <div className={styles.certificateText}>
              <p className={styles.certificateLabel}>Certificado</p>
              <p className={styles.certificateName}>{course.title}</p>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
