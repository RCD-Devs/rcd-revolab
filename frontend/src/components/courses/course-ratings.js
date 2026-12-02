"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ui from "@/components/ui/panel.module.css";

const stars = (count) => "★".repeat(count) + "☆".repeat(5 - count);

// Valoracion del curso: promedio, comentarios recientes y, para quien esta
// inscrito, su propia valoracion (se puede cambiar).
export default function CourseRatings({ course }) {
  const router = useRouter();
  const canRate = Boolean(course.viewer?.isEnrolled);
  const [value, setValue] = useState(course.myRating?.stars ?? 0);
  const [comment, setComment] = useState(course.myRating?.comment ?? "");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");
    setStatus("");
    const response = await fetch(`/api/courses/${course.id}/rating`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stars: value, comment }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error ?? "No se pudo guardar tu valoración.");
      return;
    }
    setStatus("¡Gracias por tu valoración!");
    router.refresh();
  }

  if (!canRate && course.rating.count === 0) return null;

  return (
    <section className={`${ui.card} ${ui.stack}`} style={{ marginTop: 24 }} aria-labelledby="ratings-title">
      <div className={ui.spread}>
        <h2 id="ratings-title" className={ui.sectionTitle} style={{ margin: 0 }}>
          Valoraciones
        </h2>
        {course.rating.count > 0 && (
          <span>
            <span className={ui.stars} aria-hidden="true">
              {stars(Math.round(course.rating.average))}
            </span>{" "}
            {course.rating.average.toFixed(1)} · {course.rating.count}{" "}
            {course.rating.count === 1 ? "valoración" : "valoraciones"}
          </span>
        )}
      </div>

      {canRate && (
        <form className={ui.stack} onSubmit={submit}>
          <span className={ui.label} id="my-rating-label">
            {course.myRating ? "Tu valoración" : "¿Qué te pareció el curso?"}
          </span>
          <div role="radiogroup" aria-labelledby="my-rating-label">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={value === n}
                aria-label={`${n} ${n === 1 ? "estrella" : "estrellas"}`}
                className={`${ui.starButton} ${n <= value ? ui.starButtonOn : ""}`}
                onClick={() => setValue(n)}
              >
                ★
              </button>
            ))}
          </div>
          <textarea
            className={ui.textarea}
            value={comment}
            maxLength={1000}
            placeholder="Comentario opcional"
            aria-label="Comentario de tu valoración"
            onChange={(event) => setComment(event.target.value)}
          />
          <div className={ui.row}>
            <button type="submit" className={ui.buttonPrimary} disabled={value === 0}>
              {course.myRating ? "Actualizar valoración" : "Enviar valoración"}
            </button>
            {status && <span className={ui.muted} role="status">{status}</span>}
          </div>
          {error && <p className={ui.error} role="alert">{error}</p>}
        </form>
      )}

      {course.reviews.length > 0 && (
        <ul className={ui.list}>
          {course.reviews.map((review, index) => (
            <li key={`${review.authorName}-${index}`} className={ui.listItem} style={{ display: "block" }}>
              <p className={ui.muted}>
                <span className={ui.stars} aria-label={`${review.stars} de 5`}>
                  {stars(review.stars)}
                </span>{" "}
                · {review.authorName}
              </p>
              <p style={{ margin: "4px 0 0" }}>{review.comment}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
