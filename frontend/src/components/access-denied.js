import Link from "next/link";
import styles from "@/app/status-page.module.css";

// Pantalla para cuando el backend niega el acceso a lecciones/quiz/examen
// (curso no publicado, lecciones pendientes, rango insuficiente).
export default function AccessDenied({ message, href, linkLabel = "Volver al curso" }) {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Aún no puedes entrar aquí</h1>
      <p className={styles.text}>{message}</p>
      <Link href={href} className={styles.action}>
        {linkLabel}
      </Link>
    </div>
  );
}
