"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ui from "@/components/ui/panel.module.css";

const EMPTY = { id: null, title: "", description: "", isPublished: false, courses: [] };

// Constructor de rutas: lista las rutas propias (todas, si es admin) y edita
// una a la vez: titulo, descripcion, cursos en orden y publicacion.
export default function LearningPathBuilder() {
  const [paths, setPaths] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [draft, setDraft] = useState(null);
  const [pick, setPick] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetch("/api/instructor/learning-paths")
      .then((res) => res.json())
      .then((data) => setPaths(data.paths ?? []))
      .catch(() => setError("No se pudieron cargar las rutas."));
    fetch("/api/courses")
      .then((res) => res.json())
      .then((data) => setCatalog(data.courses ?? []))
      .catch(() => {});
  }, []);

  const available = catalog.filter((course) => !draft?.courses.some((item) => item.id === course.id));

  function edit(path) {
    setError("");
    setPick("");
    setDraft(path ? { ...path, courses: [...path.courses] } : { ...EMPTY });
  }

  function addCourse() {
    const course = catalog.find((item) => item.id === pick);
    if (!course) return;
    setDraft((current) => ({ ...current, courses: [...current.courses, { id: course.id, title: course.title }] }));
    setPick("");
  }

  function move(index, delta) {
    setDraft((current) => {
      const courses = [...current.courses];
      const target = index + delta;
      if (target < 0 || target >= courses.length) return current;
      [courses[index], courses[target]] = [courses[target], courses[index]];
      return { ...current, courses };
    });
  }

  function remove(index) {
    setDraft((current) => ({ ...current, courses: current.courses.filter((_, i) => i !== index) }));
  }

  async function save(isPublished) {
    setIsSaving(true);
    setError("");
    try {
      const response = await fetch(
        draft.id ? `/api/instructor/learning-paths/${draft.id}` : "/api/instructor/learning-paths",
        {
          method: draft.id ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: draft.title,
            description: draft.description,
            courseIds: draft.courses.map((course) => course.id),
            isPublished,
          }),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "No se pudo guardar la ruta.");
        return;
      }
      setPaths((current) => [data.path, ...current.filter((path) => path.id !== data.path.id)]);
      setDraft({ ...data.path, courses: [...data.path.courses] });
    } catch {
      setError("No se pudo guardar la ruta. Revisa tu conexión.");
    } finally {
      setIsSaving(false);
    }
  }

  async function removePath() {
    if (!window.confirm(`¿Eliminar la ruta "${draft.title}"? Los cursos no se borran.`)) return;
    const response = await fetch(`/api/instructor/learning-paths/${draft.id}`, { method: "DELETE" });
    if (!response.ok) {
      setError("No se pudo eliminar la ruta.");
      return;
    }
    setPaths((current) => current.filter((path) => path.id !== draft.id));
    setDraft(null);
  }

  return (
    <div className={ui.page}>
      <div className={ui.header}>
        <div>
          <Link href="/instructor" className={ui.linkButton}>
            ← Panel de instructor
          </Link>
          <h1 className={ui.title}>Constructor de rutas</h1>
          <p className={ui.subtitle}>
            Agrupa cursos publicados en una secuencia recomendada (por ejemplo, &quot;Onboarding
            de Marketing&quot;).
          </p>
        </div>
        <button type="button" className={ui.buttonPrimary} onClick={() => edit(null)}>
          + Nueva ruta
        </button>
      </div>

      <div className={ui.grid}>
        <section className={ui.card} aria-labelledby="paths-list-title">
          <h2 id="paths-list-title" className={ui.sectionTitle}>
            Tus rutas
          </h2>
          {paths.length === 0 && <p className={ui.muted}>Todavía no hay rutas.</p>}
          <ul className={ui.list}>
            {paths.map((path) => (
              <li key={path.id} className={ui.listItem}>
                <span>
                  {path.title}
                  <span className={ui.muted}> · {path.courses.length} cursos</span>
                </span>
                <span className={ui.row}>
                  <span className={path.isPublished ? ui.badgeOk : ui.badge}>
                    {path.isPublished ? "Publicada" : "Borrador"}
                  </span>
                  <button type="button" className={ui.linkButton} onClick={() => edit(path)}>
                    Editar
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>

        {draft && (
          <section className={`${ui.card} ${ui.stack}`} aria-labelledby="path-editor-title">
            <h2 id="path-editor-title" className={ui.sectionTitle}>
              {draft.id ? "Editar ruta" : "Nueva ruta"}
            </h2>
            <label>
              <span className={ui.label}>Título</span>
              <input
                className={ui.input}
                value={draft.title}
                maxLength={120}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              />
            </label>
            <label>
              <span className={ui.label}>Descripción (opcional)</span>
              <textarea
                className={ui.textarea}
                value={draft.description}
                maxLength={1000}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              />
            </label>

            <div>
              <span className={ui.label}>Cursos, en el orden recomendado</span>
              {draft.courses.length === 0 && <p className={ui.muted}>Agrega al menos 2 cursos para publicarla.</p>}
              <ol className={ui.list}>
                {draft.courses.map((course, index) => (
                  <li key={course.id} className={ui.listItem}>
                    <span>
                      {index + 1}. {course.title}
                      {course.status && course.status !== "PUBLISHED" && (
                        <span className={ui.badgeWarn}> ya no está publicado</span>
                      )}
                    </span>
                    <span className={ui.row}>
                      <button type="button" className={ui.linkButton} onClick={() => move(index, -1)} aria-label={`Subir ${course.title}`}>
                        ↑
                      </button>
                      <button type="button" className={ui.linkButton} onClick={() => move(index, 1)} aria-label={`Bajar ${course.title}`}>
                        ↓
                      </button>
                      <button type="button" className={ui.linkButton} onClick={() => remove(index)} aria-label={`Quitar ${course.title}`}>
                        Quitar
                      </button>
                    </span>
                  </li>
                ))}
              </ol>
              <div className={ui.row}>
                <select
                  className={ui.select}
                  value={pick}
                  onChange={(event) => setPick(event.target.value)}
                  aria-label="Curso para agregar"
                  style={{ flex: 1 }}
                >
                  <option value="">Elige un curso publicado…</option>
                  {available.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
                <button type="button" className={ui.button} onClick={addCourse} disabled={!pick}>
                  Agregar
                </button>
              </div>
            </div>

            {error && <p className={ui.error} role="alert">{error}</p>}

            <div className={ui.row}>
              <button type="button" className={ui.button} onClick={() => save(false)} disabled={isSaving}>
                {draft.isPublished ? "Despublicar" : "Guardar borrador"}
              </button>
              <button type="button" className={ui.buttonPrimary} onClick={() => save(true)} disabled={isSaving}>
                {draft.isPublished ? "Guardar y mantener publicada" : "Publicar ruta"}
              </button>
              {draft.id && (
                <>
                  <Link href={`/rutas/${draft.slug}`} className={ui.button} target="_blank">
                    Ver
                  </Link>
                  <button type="button" className={ui.buttonDanger} onClick={removePath}>
                    Eliminar
                  </button>
                </>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
