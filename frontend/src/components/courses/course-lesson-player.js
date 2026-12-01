"use client";

import { useEffect, useRef } from "react";
import styles from "./course-lesson-player.module.css";

const SAVE_EVERY_SECONDS = 15;
const COMPLETION_RATIO = 0.8; // mismo umbral que el backend (spec §6)

// Reproductor de la leccion: retoma donde quedo el alumno, guarda la
// posicion cada ~15 s (y al pausar/salir), y avisa una sola vez cuando se
// vio el 80% para que la leccion quede completada.
export default function CourseLessonPlayer({
  lessonId,
  videoUrl,
  startAt = 0,
  isCompleted = false,
  onReachedCompletion,
  ariaLabel = "Reproducir lección",
}) {
  const videoRef = useRef(null);
  const lastSavedRef = useRef(startAt);
  const completionSentRef = useRef(isCompleted);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    function savePosition() {
      const position = Math.floor(video.currentTime);
      if (!lessonId || position === lastSavedRef.current) return Promise.resolve();
      lastSavedRef.current = position;
      return fetch(`/api/lessons/${lessonId}/position`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ positionSeconds: position }),
        keepalive: true,
      }).catch(() => {});
    }

    function handleLoaded() {
      // Retomar salvo que ya estuviera casi al final.
      if (startAt > 0 && startAt < video.duration - 5) video.currentTime = startAt;
    }

    async function handleTimeUpdate() {
      if (Math.abs(video.currentTime - lastSavedRef.current) >= SAVE_EVERY_SECONDS) savePosition();

      if (
        !completionSentRef.current &&
        video.duration &&
        video.currentTime >= video.duration * COMPLETION_RATIO
      ) {
        completionSentRef.current = true;
        await savePosition();
        onReachedCompletion?.();
      }
    }

    video.addEventListener("loadedmetadata", handleLoaded);
    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("pause", savePosition);
    return () => {
      savePosition();
      video.removeEventListener("loadedmetadata", handleLoaded);
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("pause", savePosition);
    };
  }, [lessonId, startAt, onReachedCompletion]);

  if (!videoUrl) {
    return (
      <div className={styles.player}>
        <p className={styles.empty}>Esta lección todavía no tiene video.</p>
      </div>
    );
  }

  return (
    <div className={styles.player}>
      {/* preload="metadata" muestra el primer frame real como preview. */}
      <video
        ref={videoRef}
        src={videoUrl}
        controls
        preload="metadata"
        className={styles.video}
        aria-label={ariaLabel}
      />
    </div>
  );
}
