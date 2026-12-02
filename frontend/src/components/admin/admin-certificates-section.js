"use client";

import { useEffect, useState } from "react";
import ui from "@/components/ui/panel.module.css";

const formatDate = (value) =>
  new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));

// Certificados emitidos: busqueda, enlace de verificacion y revocacion con motivo.
export default function AdminCertificatesSection() {
  const [query, setQuery] = useState("");
  const [certificates, setCertificates] = useState([]);
  const [revoking, setRevoking] = useState(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      fetch(`/api/admin/certificates?q=${encodeURIComponent(query)}`)
        .then((res) => res.json())
        .then((data) => setCertificates(data.certificates ?? []))
        .catch(() => setError("No se pudieron cargar los certificados."));
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  async function revoke(certificate) {
    setError("");
    const response = await fetch(`/api/admin/certificates/${certificate.id}/revoke`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error ?? "No se pudo revocar.");
      return;
    }
    setCertificates((current) =>
      current.map((item) =>
        item.id === certificate.id ? { ...item, revokedAt: data.revokedAt, revokedReason: reason } : item,
      ),
    );
    setRevoking(null);
    setReason("");
  }

  return (
    <section className={`${ui.card} ${ui.stack}`} style={{ marginTop: 24 }} aria-labelledby="admin-certificates-title">
      <div className={ui.spread}>
        <h2 id="admin-certificates-title" className={ui.sectionTitle} style={{ margin: 0 }}>
          Certificados emitidos
        </h2>
        <input
          className={ui.input}
          style={{ maxWidth: 320 }}
          value={query}
          placeholder="Buscar por persona, correo o curso"
          aria-label="Buscar certificados"
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {error && <p className={ui.error} role="alert">{error}</p>}
      {certificates.length === 0 && <p className={ui.muted}>No hay certificados para mostrar.</p>}

      <ul className={ui.list}>
        {certificates.map((certificate) => (
          <li key={certificate.id} className={ui.listItem}>
            <span className={ui.stack} style={{ gap: 2 }}>
              <span>
                {certificate.recipientName} · {certificate.courseTitle}
              </span>
              <span className={ui.muted}>
                {certificate.recipientEmail} · emitido {formatDate(certificate.issuedAt)}
                {certificate.revokedAt && ` · revocado: ${certificate.revokedReason}`}
              </span>
            </span>
            <span className={ui.row}>
              <span className={certificate.revokedAt ? ui.badgeWarn : ui.badgeOk}>
                {certificate.revokedAt ? "Revocado" : "Válido"}
              </span>
              <a href={`/verificar/${certificate.id}`} target="_blank" rel="noreferrer" className={ui.linkButton}>
                Verificación
              </a>
              {!certificate.revokedAt && (
                <button
                  type="button"
                  className={ui.linkButton}
                  style={{ color: "var(--color-error)" }}
                  onClick={() => setRevoking(certificate.id)}
                >
                  Revocar
                </button>
              )}
            </span>
            {revoking === certificate.id && (
              <div className={ui.stack} style={{ width: "100%" }}>
                <label>
                  <span className={ui.label}>Motivo de la revocación (lo verá la persona)</span>
                  <input
                    className={ui.input}
                    value={reason}
                    maxLength={500}
                    onChange={(event) => setReason(event.target.value)}
                  />
                </label>
                <span className={ui.row}>
                  <button type="button" className={ui.buttonDanger} onClick={() => revoke(certificate)} disabled={!reason.trim()}>
                    Revocar certificado
                  </button>
                  <button type="button" className={ui.linkButton} onClick={() => setRevoking(null)}>
                    Cancelar
                  </button>
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
