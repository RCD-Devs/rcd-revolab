"use client";

import { useEffect, useState } from "react";
import ui from "@/components/ui/panel.module.css";

const KINDS = [
  { id: "categories", title: "Categorías del catálogo", hint: "Para explorar y filtrar cursos." },
  { id: "departments", title: "Áreas", hint: "A qué área pertenece cada persona y cada curso." },
];

function CatalogList({ kind }) {
  const [items, setItems] = useState([]);
  const [newLabel, setNewLabel] = useState("");
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/admin/catalog/${kind.id}`)
      .then((res) => res.json())
      .then((data) => setItems(data.items ?? []))
      .catch(() => setError("No se pudo cargar la lista."));
  }, [kind.id]);

  async function request(url, method, body) {
    setError("");
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error ?? "No se pudo guardar.");
      return null;
    }
    return data;
  }

  async function create(event) {
    event.preventDefault();
    const data = await request(`/api/admin/catalog/${kind.id}`, "POST", { label: newLabel });
    if (!data) return;
    setItems((current) => [...current, data.item].sort((a, b) => a.label.localeCompare(b.label)));
    setNewLabel("");
  }

  async function rename(item) {
    const data = await request(`/api/admin/catalog/${kind.id}/${item.id}`, "PATCH", { label: editing.label });
    if (!data) return;
    setItems((current) => current.map((entry) => (entry.id === item.id ? { ...entry, label: data.item.label } : entry)));
    setEditing(null);
  }

  async function remove(item) {
    if (!window.confirm(`¿Eliminar "${item.label}"?`)) return;
    const data = await request(`/api/admin/catalog/${kind.id}/${item.id}`, "DELETE");
    if (data) setItems((current) => current.filter((entry) => entry.id !== item.id));
  }

  return (
    <section className={`${ui.card} ${ui.stack}`} aria-labelledby={`catalog-${kind.id}`}>
      <div>
        <h2 id={`catalog-${kind.id}`} className={ui.sectionTitle} style={{ marginBottom: 4 }}>
          {kind.title}
        </h2>
        <p className={ui.muted}>{kind.hint}</p>
      </div>

      <ul className={ui.list}>
        {items.map((item) => (
          <li key={item.id} className={ui.listItem}>
            {editing?.id === item.id ? (
              <input
                className={ui.input}
                value={editing.label}
                maxLength={80}
                aria-label={`Nuevo nombre para ${item.label}`}
                onChange={(event) => setEditing({ ...editing, label: event.target.value })}
                onKeyDown={(event) => event.key === "Enter" && rename(item)}
                style={{ flex: 1 }}
              />
            ) : (
              <span>
                {item.label}
                <span className={ui.muted}>
                  {" "}
                  · {item.courses} cursos{kind.id === "departments" ? ` · ${item.users} personas` : ""}
                </span>
              </span>
            )}
            <span className={ui.row}>
              {editing?.id === item.id ? (
                <>
                  <button type="button" className={ui.linkButton} onClick={() => rename(item)}>
                    Guardar
                  </button>
                  <button type="button" className={ui.linkButton} onClick={() => setEditing(null)}>
                    Cancelar
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className={ui.linkButton} onClick={() => setEditing({ id: item.id, label: item.label })}>
                    Renombrar
                  </button>
                  <button
                    type="button"
                    className={ui.linkButton}
                    style={{ color: "var(--color-error)" }}
                    onClick={() => remove(item)}
                  >
                    Eliminar
                  </button>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>

      <form className={ui.row} onSubmit={create}>
        <input
          className={ui.input}
          value={newLabel}
          maxLength={80}
          placeholder="Nombre nuevo"
          aria-label={`Agregar a ${kind.title}`}
          onChange={(event) => setNewLabel(event.target.value)}
          style={{ flex: 1 }}
        />
        <button type="submit" className={ui.button} disabled={!newLabel.trim()}>
          Agregar
        </button>
      </form>
      {error && <p className={ui.error} role="alert">{error}</p>}
    </section>
  );
}

export default function AdminCatalogSection() {
  return (
    <div className={ui.grid} style={{ marginTop: 24 }}>
      {KINDS.map((kind) => (
        <CatalogList key={kind.id} kind={kind} />
      ))}
    </div>
  );
}
