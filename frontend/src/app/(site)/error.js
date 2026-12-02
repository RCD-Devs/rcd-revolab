"use client";

import Link from "next/link";
import styles from "../status-page.module.css";

// Pantalla para errores inesperados dentro del sitio (antes: 500 sin UI).
export default function SiteError({ reset }) {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Algo salió mal</h1>
      <p className={styles.text}>
        Tuvimos un problema al cargar esta página. Intenta de nuevo; si sigue pasando, avísale al
        equipo de RevoLab.
      </p>
      <button type="button" className={styles.action} onClick={reset}>
        Reintentar
      </button>
      <Link href="/home">Volver al inicio</Link>
    </div>
  );
}
