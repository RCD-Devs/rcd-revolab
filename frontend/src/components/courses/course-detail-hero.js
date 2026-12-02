import Image from "next/image";
import styles from "./course-detail-hero.module.css";

export default function CourseDetailHero({ course }) {
  return (
    <section className={styles.hero}>
      <div className={styles.background}>
        <Image
          src={course.image}
          alt=""
          fill
          className={styles.backgroundImage}
          priority
        />
        <div className={styles.backgroundOverlay} />
      </div>

      <div className={styles.content}>
        <div className={styles.badges}>
          {course.category && <span className={styles.badgePrimary}>{course.category}</span>}
          {course.level && <span className={styles.badgeSecondary}>{course.level}</span>}
          {course.isPreview && (
            <span className={styles.badgeSecondary}>
              {course.status === "REVIEW" ? "En revisión" : "Borrador"} · vista previa
            </span>
          )}
          {course.status === "ARCHIVED" && <span className={styles.badgeSecondary}>Archivado</span>}
          {course.requiredRank && (
            <span className={styles.badgeSecondary}>Exclusivo: {course.requiredRank} o superior</span>
          )}
          {course.rating?.count > 0 && (
            <span className={styles.badgeSecondary}>
              ★ {course.rating.average.toFixed(1)} ({course.rating.count})
            </span>
          )}
        </div>

        <h1 className={styles.title}>{course.title}</h1>

        <div className={styles.instructor}>
          {course.instructorImage && (
            <Image
              src={course.instructorImage}
              alt=""
              width={40}
              height={40}
              className={styles.instructorPhoto}
            />
          )}
          <div className={styles.instructorInfo}>
            <p className={styles.instructorName}>{course.instructorName}</p>
            <p className={styles.instructorRole}>{course.department ?? "Instructor"}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
