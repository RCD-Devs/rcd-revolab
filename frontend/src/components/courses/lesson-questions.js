"use client";

import { useEffect, useState } from "react";
import ui from "@/components/ui/panel.module.css";

const formatDate = (value) =>
  new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short" }).format(new Date(value));

function Entry({ entry, onDelete }) {
  return (
    <div className={ui.stack} style={{ gap: 4 }}>
      <p className={ui.muted}>
        <strong style={{ color: "var(--color-white)" }}>{entry.authorName}</strong>
        {entry.isStaff && <span className={ui.badgeOk} style={{ marginLeft: 6 }}>Equipo docente</span>} ·{" "}
        {formatDate(entry.createdAt)}
        {entry.canDelete && (
          <>
            {" · "}
            <button type="button" className={ui.linkButton} onClick={() => onDelete(entry.id)}>
              Eliminar
            </button>
          </>
        )}
      </p>
      <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{entry.body}</p>
    </div>
  );
}

// Q&A de la leccion: preguntas de quienes toman el curso y respuestas
// (las del instructor o un admin se marcan como "Equipo docente").
export default function LessonQuestions({ lessonId }) {
  const [questions, setQuestions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/lessons/${lessonId}/questions`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.error) setError(data.error);
        setQuestions(data.questions ?? []);
      })
      .catch(() => active && setError("No se pudieron cargar las preguntas."))
      .finally(() => active && setIsLoading(false));
    return () => {
      active = false;
    };
  }, [lessonId]);

  async function send(url, text) {
    setError("");
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: text }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error ?? "No se pudo enviar.");
      return null;
    }
    return data;
  }

  async function ask(event) {
    event.preventDefault();
    const data = await send(`/api/lessons/${lessonId}/questions`, body);
    if (!data) return;
    setQuestions((current) => [data.question, ...current]);
    setBody("");
  }

  async function answer(event, questionId) {
    event.preventDefault();
    const data = await send(`/api/lesson-questions/${questionId}/replies`, reply);
    if (!data) return;
    setQuestions((current) =>
      current.map((question) =>
        question.id === questionId ? { ...question, replies: [...question.replies, data.reply] } : question,
      ),
    );
    setReply("");
    setReplyTo(null);
  }

  async function remove(id) {
    if (!window.confirm("¿Eliminar este mensaje?")) return;
    const response = await fetch(`/api/lesson-questions/${id}`, { method: "DELETE" });
    if (!response.ok) {
      setError("No se pudo eliminar.");
      return;
    }
    setQuestions((current) =>
      current
        .filter((question) => question.id !== id)
        .map((question) => ({ ...question, replies: question.replies.filter((item) => item.id !== id) })),
    );
  }

  return (
    <div className={ui.stack}>
      <form className={ui.stack} onSubmit={ask}>
        <label>
          <span className={ui.label}>¿Tienes una duda sobre esta lección?</span>
          <textarea
            className={ui.textarea}
            value={body}
            maxLength={2000}
            placeholder="Escribe tu pregunta para el instructor y tus compañeros"
            onChange={(event) => setBody(event.target.value)}
          />
        </label>
        <button type="submit" className={ui.buttonPrimary} disabled={!body.trim()} style={{ alignSelf: "flex-start" }}>
          Publicar pregunta
        </button>
      </form>

      {error && <p className={ui.error} role="alert">{error}</p>}
      {isLoading && <p className={ui.muted}>Cargando preguntas…</p>}
      {!isLoading && questions.length === 0 && !error && (
        <p className={ui.muted}>Todavía no hay preguntas. ¡Sé la primera persona en preguntar!</p>
      )}

      <ul className={ui.list}>
        {questions.map((question) => (
          <li key={question.id} className={ui.listItem} style={{ display: "block" }}>
            <Entry entry={question} onDelete={remove} />
            {question.replies.length > 0 && (
              <ul className={`${ui.list} ${ui.stack}`} style={{ margin: "12px 0 0 16px", paddingLeft: 12, borderLeft: "2px solid var(--color-card-border)" }}>
                {question.replies.map((item) => (
                  <li key={item.id}>
                    <Entry entry={item} onDelete={remove} />
                  </li>
                ))}
              </ul>
            )}
            {replyTo === question.id ? (
              <form className={ui.stack} style={{ marginTop: 8 }} onSubmit={(event) => answer(event, question.id)}>
                <textarea
                  className={ui.textarea}
                  value={reply}
                  maxLength={2000}
                  aria-label="Tu respuesta"
                  onChange={(event) => setReply(event.target.value)}
                />
                <span className={ui.row}>
                  <button type="submit" className={ui.button} disabled={!reply.trim()}>
                    Responder
                  </button>
                  <button type="button" className={ui.linkButton} onClick={() => setReplyTo(null)}>
                    Cancelar
                  </button>
                </span>
              </form>
            ) : (
              <button
                type="button"
                className={ui.linkButton}
                style={{ marginTop: 8 }}
                onClick={() => {
                  setReplyTo(question.id);
                  setReply("");
                }}
              >
                Responder
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
