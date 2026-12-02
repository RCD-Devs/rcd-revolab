import Link from "next/link";
import { getCertificateVerification } from "@revolab/backend/services/certificates";
import ui from "@/components/ui/panel.module.css";

export const metadata = {
  title: "Verificar certificado",
  description: "Verificación pública de certificados de RevoLab.",
};

// Publica (sin sesion): es el enlace que se comparte en LinkedIn.
export default async function VerifyCertificatePage({ params }) {
  const { id } = await params;
  const certificate = await getCertificateVerification(id);

  return (
    <div className={ui.page} style={{ maxWidth: 640 }}>
      <div className={`${ui.card} ${ui.stack}`}>
        <p className={ui.muted}>Verificación de certificado · RevoLab</p>
        {!certificate && (
          <>
            <h1 className={ui.title}>Certificado no encontrado</h1>
            <p className={ui.muted}>Revisa que el enlace esté completo.</p>
          </>
        )}
        {certificate && (
          <>
            <span className={certificate.valid ? ui.badgeOk : ui.badgeWarn} style={{ alignSelf: "flex-start" }}>
              {certificate.valid ? "Certificado válido" : "Certificado revocado"}
            </span>
            <h1 className={ui.title}>{certificate.recipientName}</h1>
            <p className={ui.subtitle}>
              completó el curso <strong>{certificate.courseTitle}</strong> el {certificate.issuedAt}.
            </p>
            {!certificate.valid && (
              <p className={ui.error}>Este certificado fue revocado el {certificate.revokedAt}.</p>
            )}
            <p className={ui.muted}>ID: {certificate.id}</p>
            <Link href={`/cursos/${certificate.courseId}`} className={ui.button} style={{ alignSelf: "flex-start" }}>
              Ver el curso
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
