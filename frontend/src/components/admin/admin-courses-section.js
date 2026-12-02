"use client";

import { useState } from "react";
import Link from "next/link";
import ui from "@/components/ui/panel.module.css";

const STATUS = {
  DRAFT: { label: "Borrador", className: ui.badge },
  REVIEW: { label: "En revisión", className: ui.badgeWarn },
  PUBLISHED: { label: "Publicado", className: ui.badgeOk },
  ARCHIVED: { label: "Archivado", className: ui.badge },
};

async function post(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, data };
}

// Cursos para el admin: cola de revision arriba (aprobar / devolver con
// motivo) y el listado completo con sus acciones. Funciona igual en movil.
export default function AdminCoursesSection({ courses, onChanged }) {
  const [error, setError] = useState("");
  const [rejecting, setRejecting] = useState(null);
  const [note, setNote] = useState("");
  const inReview = courses.filter((course) => course.status === "REVIEW");

  async function run(request, fallback) {
    setError("");
    const { ok, data } = await request;
    if (!ok) {
      setError([data.error ?? fallback, ...(data.errors ?? [])].join(" "));
      return false;
    }
    onChanged();
    return true;
  }

  const approve = (course) =>
    run(post(`/api/admin/courses/${course.id}/review`, { decision: "approve" }), "No se pudo aprobar.");

  async function reject(course) {
    const done = await run(
      post(`/api/admin/courses/${course.id}/review`, { decision: "reject", note }),
      "No se pudo devolver el curso.",
    );
    if (done) {
      setRejecting(null);
      setNote("");
    }
  }

  function togglePublish(course) {
    if (course.status === "PUBLISHED" && !window.confirm(`¿Despublicar "${course.title}"? Dejará de estar disponible para los alumnos.`)) return;
    const action = course.status === "PUBLISHED" ? "unpublish" : "publish";
    run(post(`/api/instructor/courses/${course.id}/${action}`), "No se pudo cambiar el estado.");
  }

  function toggleArchive(course) {
    const archived = course.status !== "ARCHIVED";
    if (archived && !window.confirm(`¿Archivar "${course.title}"? Sale del catálogo; quienes ya lo toman conservan el acceso.`)) return;
    run(post(`/api/instructor/courses/${course.id}/archive`, { archived }), "No se pudo archivar.");
  }

  async function remove(course) {
    if (!window.confirm(`¿Eliminar "${course.title}"? No se puede deshacer.`)) return;
    const response = await fetch(`/api/instructor/courses/${course.id}`, { method: "DELETE" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.course?.deleted === false || data.deleted === false) {
      setError(data.error ?? data.course?.error ?? "No se pudo eliminar el curso.");
      return;
    }
    onChanged();
  }

  return (
    <div className={ui.stack} style={{ marginTop: 24 }}>
      {error && <p className={ui.error} role="alert">{error}</p>}

      <section className={ui.card} aria-labelledby="admin-review-title">
        <h2 id="admin-review-title" className={ui.sectionTitle}>
          Cursos por revisar {inReview.length > 0 && <span className={ui.badgeWarn}>{inReview.length}</span>}
        </h2>
        {inReview.length === 0 && <p className={ui.muted}>No hay cursos esperando revisión.</p>}
        <ul className={ui.list}>
          {inReview.map((course) => (
            <li key={course.id} className={ui.listItem}>
              <span>
                {course.title}
                <span className={ui.muted}> · {course.instructorName}</span>
              </span>
              <span className={ui.row}>
                <Link href={`/cursos/${course.id}`} className={ui.button} target="_blank">
                  Vista previa
                </Link>
                <button type="button" className={ui.buttonPrimary} onClick={() => approve(course)}>
                  Aprobar y publicar
                </button>
                <button type="button" className={ui.buttonDanger} onClick={() => setRejecting(course.id)}>
                  Devolver
                </button>
              </span>
              {rejecting === course.id && (
                <div className={ui.stack} style={{ width: "100%" }}>
                  <label>
                    <span className={ui.label}>¿Qué debe ajustar el instructor?</span>
                    <textarea
                      className={ui.textarea}
                      value={note}
                      maxLength={1000}
                      onChange={(event) => setNote(event.target.value)}
                    />
                  </label>
                  <span className={ui.row}>
                    <button type="button" className={ui.buttonDanger} onClick={() => reject(course)} disabled={!note.trim()}>
                      Devolver a borrador
                    </button>
                    <button type="button" className={ui.linkButton} onClick={() => setRejecting(null)}>
                      Cancelar
                    </button>
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className={ui.card} aria-labelledby="admin-courses-title">
        <h2 id="admin-courses-title" className={ui.sectionTitle}>
          Todos los cursos
        </h2>
        {courses.length === 0 && <p className={ui.muted}>No hay cursos todavía.</p>}
        <ul className={ui.list}>
          {courses.map((course) => {
            const status = STATUS[course.status] ?? STATUS.DRAFT;
            return (
              <li key={course.id} className={ui.listItem}>
                <span className={ui.stack} style={{ gap: 2 }}>
                  <span>
                    {course.title}{" "}
                    {course.visibility === "HIDDEN" && <span className={ui.badge}>Oculto</span>}
                  </span>
                  <span className={ui.muted}>
                    {course.instructorName} · {course.students} estudiantes
                  </span>
                </span>
                <span className={ui.row}>
                  <span className={status.className}>{status.label}</span>
                  <Link href={`/instructor/cursos/${course.id}/editar`} className={ui.linkButton}>
                    Editar
                  </Link>
                  <Link href={`/instructor/cursos/${course.id}/estudiantes`} className={ui.linkButton}>
                    Estudiantes
                  </Link>
                  {course.status !== "ARCHIVED" && (
                    <button type="button" className={ui.linkButton} onClick={() => togglePublish(course)}>
                      {course.status === "PUBLISHED" ? "Despublicar" : "Publicar"}
                    </button>
                  )}
                  {(course.status === "PUBLISHED" || course.status === "ARCHIVED") && (
                    <button type="button" className={ui.linkButton} onClick={() => toggleArchive(course)}>
                      {course.status === "ARCHIVED" ? "Reactivar" : "Archivar"}
                    </button>
                  )}
                  <button type="button" className={ui.linkButton} style={{ color: "var(--color-error)" }} onClick={() => remove(course)}>
                    Eliminar
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
