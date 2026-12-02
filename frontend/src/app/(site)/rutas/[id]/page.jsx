import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { getLearningPath } from "@revolab/backend/services/learning-paths";
import ui from "@/components/ui/panel.module.css";

const STATUS_LABELS = { COMPLETED: "Completado", IN_PROGRESS: "En curso" };

export default async function LearningPathPage({ params }) {
  const { id } = await params;
  const session = await auth();
  const viewer = session?.user ? { id: session.user.id, role: session.user.role } : null;
  const path = await getLearningPath(id, viewer);
  if (!path) notFound();

  return (
    <div className={ui.page}>
      <div className={ui.header}>
        <div>
          <Link href="/rutas" className={ui.linkButton}>
            ← Rutas de aprendizaje
          </Link>
          <h1 className={ui.title}>{path.title}</h1>
          {path.description && <p className={ui.subtitle}>{path.description}</p>}
          {path.author && <p className={ui.muted}>Creada por {path.author}</p>}
        </div>
        {viewer && (
          <div style={{ minWidth: 220 }}>
            <p className={ui.muted}>
              {path.completedCount} de {path.courseCount} cursos · {path.progress}%
            </p>
            <div className={ui.progressTrack}>
              <div className={ui.progressFill} style={{ width: `${path.progress}%` }} />
            </div>
          </div>
        )}
      </div>

      {!path.isPublished && (
        <p className={ui.notice}>Vista previa: esta ruta todavía no está publicada.</p>
      )}

      <ol className={`${ui.list} ${ui.stack}`} style={{ marginTop: 16 }}>
        {path.courses.map((course, index) => (
          <li key={course.id} className={ui.card}>
            <div className={ui.spread}>
              <div>
                <p className={ui.muted}>Paso {index + 1}</p>
                <h2 className={ui.sectionTitle} style={{ margin: 0 }}>
                  {course.title}
                </h2>
                {course.level && <p className={ui.muted}>{course.level}</p>}
              </div>
              <div className={ui.row}>
                {course.status && (
                  <span className={course.status === "COMPLETED" ? ui.badgeOk : ui.badgeWarn}>
                    {STATUS_LABELS[course.status]}
                  </span>
                )}
                <Link
                  href={`/cursos/${course.id}`}
                  className={course.id === path.nextCourseId ? ui.buttonPrimary : ui.button}
                >
                  {course.status === "COMPLETED" ? "Repasar" : course.id === path.nextCourseId ? "Siguiente paso" : "Ver curso"}
                </Link>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
