"use client";

import { useEffect, useState } from "react";
import modalStyles from "./instructor-lesson-editor-modal.module.css";
import styles from "./instructor-quiz-editor.module.css";

const emptyOption = (isCorrect = false) => ({ label: "", isCorrect });
const emptyQuestion = () => ({
  text: "",
  options: [emptyOption(true), emptyOption()],
});

// Editor de preguntas de opcion unica (2 a 4 opciones, una correcta). Se usa
// para el quiz de una leccion y para el examen final del curso: ambos se
// guardan completos con PUT a `endpoint` (el backend valida lo mismo).
export default function InstructorQuizEditor({
  endpoint,
  defaultTitle,
  onSaved,
}) {
  const [isLoading, setIsLoading] = useState(true);
  const [title, setTitle] = useState(defaultTitle);
  const [description, setDescription] = useState("");
  const [passThreshold, setPassThreshold] = useState(80);
  const [questions, setQuestions] = useState([emptyQuestion()]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedHint, setSavedHint] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(endpoint)
      .then((response) => response.json())
      .then((data) => {
        const quiz = data.quiz ?? data.exam;
        if (!active || !quiz) return;
        setTitle(quiz.title);
        setDescription(quiz.description ?? "");
        setPassThreshold(quiz.passThreshold);
        setQuestions(quiz.questions);
      })
      .catch(() => {})
      .finally(() => active && setIsLoading(false));
    return () => {
      active = false;
    };
  }, [endpoint]);

  const updateQuestion = (index, changes) =>
    setQuestions((current) =>
      current.map((q, i) => (i === index ? { ...q, ...changes } : q))
    );

  const updateOption = (questionIndex, optionIndex, changes) =>
    updateQuestion(questionIndex, {
      options: questions[questionIndex].options.map((option, i) =>
        i === optionIndex ? { ...option, ...changes } : option
      ),
    });

  const markCorrect = (questionIndex, optionIndex) =>
    updateQuestion(questionIndex, {
      options: questions[questionIndex].options.map((option, i) => ({
        ...option,
        isCorrect: i === optionIndex,
      })),
    });

  function removeOption(questionIndex, optionIndex) {
    const options = questions[questionIndex].options.filter(
      (_, i) => i !== optionIndex
    );
    // Si se borro la correcta, la primera pasa a serlo (siempre debe haber una).
    if (!options.some((option) => option.isCorrect))
      options[0] = { ...options[0], isCorrect: true };
    updateQuestion(questionIndex, { options });
  }

  async function handleSave() {
    setIsSaving(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          passThreshold: Number(passThreshold),
          questions,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "No se pudo guardar.");
        return;
      }
      setSavedHint(true);
      setTimeout(() => setSavedHint(false), 2000);
      onSaved?.({
        title,
        passThreshold: Number(passThreshold),
        questionCount: questions.length,
      });
    } catch {
      setError("No se pudo guardar. Revisa tu conexión.");
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading)
    return <p className={modalStyles.hint}>Cargando preguntas...</p>;

  return (
    <div className={styles.editor}>
      <div className={styles.row}>
        <label className={modalStyles.field}>
          <span className={modalStyles.label}>Título</span>
          <input
            className={modalStyles.input}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label className={`${modalStyles.field} ${styles.threshold}`}>
          <span className={modalStyles.label}>% para aprobar</span>
          <input
            type="number"
            min={1}
            max={100}
            className={modalStyles.input}
            value={passThreshold}
            onChange={(event) => setPassThreshold(event.target.value)}
          />
        </label>
      </div>

      <label className={modalStyles.field}>
        <span className={modalStyles.label}>Instrucciones (opcional)</span>
        <textarea
          className={modalStyles.textarea}
          rows={2}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>

      {questions.map((question, questionIndex) => (
        <fieldset key={questionIndex} className={styles.question}>
          <legend className={modalStyles.label}>
            Pregunta {questionIndex + 1}
          </legend>
          <textarea
            className={modalStyles.textarea}
            rows={2}
            placeholder="Escribe la pregunta..."
            aria-label={`Enunciado de la pregunta ${questionIndex + 1}`}
            value={question.text}
            onChange={(event) =>
              updateQuestion(questionIndex, { text: event.target.value })
            }
          />

          {question.options.map((option, optionIndex) => (
            <div key={optionIndex} className={styles.option}>
              <input
                type="radio"
                name={`correct-${questionIndex}`}
                checked={option.isCorrect}
                onChange={() => markCorrect(questionIndex, optionIndex)}
                aria-label={`Marcar opción ${optionIndex + 1} como correcta`}
              />
              <input
                className={modalStyles.input}
                placeholder={`Opción ${optionIndex + 1}`}
                aria-label={`Texto de la opción ${optionIndex + 1}`}
                value={option.label}
                onChange={(event) =>
                  updateOption(questionIndex, optionIndex, {
                    label: event.target.value,
                  })
                }
              />
              {question.options.length > 2 && (
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => removeOption(questionIndex, optionIndex)}
                  aria-label={`Quitar opción ${optionIndex + 1}`}
                >
                  ✕
                </button>
              )}
            </div>
          ))}

          <div className={styles.questionActions}>
            {question.options.length < 4 && (
              <button
                type="button"
                className={styles.linkButton}
                onClick={() =>
                  updateQuestion(questionIndex, {
                    options: [...question.options, emptyOption()],
                  })
                }
              >
                + Opción
              </button>
            )}
            {questions.length > 1 && (
              <button
                type="button"
                className={styles.linkButton}
                onClick={() =>
                  setQuestions((current) =>
                    current.filter((_, i) => i !== questionIndex)
                  )
                }
              >
                Eliminar pregunta
              </button>
            )}
          </div>
        </fieldset>
      ))}

      <p className={modalStyles.hint}>
        Marca con el círculo la respuesta correcta de cada pregunta.
      </p>

      <button
        type="button"
        className={modalStyles.secondaryButton}
        onClick={() => setQuestions((current) => [...current, emptyQuestion()])}
      >
        + Agregar pregunta
      </button>

      {error && <p className={modalStyles.error}>{error}</p>}

      <button
        type="button"
        className={modalStyles.primaryButton}
        onClick={handleSave}
        disabled={isSaving}
      >
        {isSaving
          ? "Guardando..."
          : savedHint
            ? "Guardado ✓"
            : "Guardar preguntas"}
      </button>
    </div>
  );
}
