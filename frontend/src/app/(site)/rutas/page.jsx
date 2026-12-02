import Link from "next/link";
import { auth } from "@/auth";
import { listLearningPaths } from "@revolab/backend/services/learning-paths";
import ui from "@/components/ui/panel.module.css";

export const metadata = {
  title: "Rutas de aprendizaje",
  description: "Secuencias de cursos recomendadas para crecer en RevoLab.",
};

export default async function LearningPathsPage() {
  const session = await auth();
  const paths = await listLearningPaths(session?.user?.id ?? null);

  return (
    <div className={ui.page}>
      <div className={ui.header}>
        <div>
          <h1 className={ui.title}>Rutas de aprendizaje</h1>
          <p className={ui.subtitle}>Cursos ordenados para avanzar paso a paso en un tema.</p>
        </div>
      </div>

      {paths.length === 0 && <p className={ui.muted}>Todavía no hay rutas publicadas.</p>}

      <div className={ui.grid}>
        {paths.map((path) => (
          <Link key={path.id} href={`/rutas/${path.id}`} className={`${ui.card} ${ui.stack}`} style={{ textDecoration: "none", color: "inherit" }}>
            <h2 className={ui.sectionTitle} style={{ margin: 0 }}>
              {path.title}
            </h2>
            {path.description && <p className={ui.muted}>{path.description}</p>}
            <p className={ui.muted}>
              {path.courseCount} cursos
              {session?.user && ` · ${path.completedCount} completados`}
            </p>
            {session?.user && (
              <div className={ui.progressTrack} aria-label={`Avance ${path.progress}%`}>
                <div className={ui.progressFill} style={{ width: `${path.progress}%` }} />
              </div>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}
