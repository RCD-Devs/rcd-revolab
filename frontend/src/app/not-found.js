import Link from "next/link";
import styles from "./status-page.module.css";

export const metadata = { title: "Página no encontrada | RevoLab" };

export default function NotFound() {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>No encontramos esta página</h1>
      <p className={styles.text}>
        Puede que el enlace esté mal escrito o que el contenido ya no esté disponible.
      </p>
      <Link href="/home" className={styles.action}>
        Volver al inicio
      </Link>
    </div>
  );
}
