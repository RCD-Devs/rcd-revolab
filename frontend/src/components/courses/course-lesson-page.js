"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import CourseLessonPlayer from "@/components/courses/course-lesson-player";
import CourseLessonSidebar from "@/components/courses/course-lesson-sidebar";
import CourseLessonBody from "@/components/courses/course-lesson-body";
import CourseModuleCta from "@/components/courses/course-module-cta";
import ctaStyles from "@/components/courses/course-module-cta.module.css";
import CourseLessonNav from "@/components/courses/course-lesson-nav";
import styles from "./course-lesson-page.module.css";

// Como se completa cada tipo (mismas reglas que el backend):
// TEXT al abrirla, VIDEO al ver el 80%, QUIZ al aprobar su quiz.
export default function CourseLessonPage({ lessonData }) {
  const router = useRouter();
  const { course, modules, exam, lesson, previousLesson, nextLesson, progress, transcript, lessonLabel, quiz, isPreview } =
    lessonData;

  const [isCompleted, setIsCompleted] = useState(lesson.completed);
  const [isSaving, setIsSaving] = useState(false);
  const [completeError, setCompleteError] = useState("");

  const markComplete = useCallback(async () => {
    setIsSaving(true);
    setCompleteError("");
    try {
      const response = await fetch(`/api/lessons/${lesson.id}/complete`, { method: "POST" });
      if (response.ok) {
        setIsCompleted(true);
        router.refresh();
      } else {
        const data = await response.json().catch(() => ({}));
        setCompleteError(data.error ?? "No se pudo marcar la lección.");
      }
    } finally {
      setIsSaving(false);
    }
  }, [lesson.id, router]);

  // Una leccion de texto se completa al abrirla (spec §6).
  useEffect(() => {
    if (lesson.type !== "TEXT" || lesson.completed) return;
    fetch(`/api/lessons/${lesson.id}/complete`, { method: "POST" })
      .then((response) => {
        if (!response.ok) return;
        setIsCompleted(true);
        router.refresh();
      })
      .catch(() => {});
  }, [lesson.id, lesson.type, lesson.completed, router]);

  const hasPlayableVideo = lesson.type === "VIDEO" && Boolean(lesson.videoUrl);
  // Sin video medible (o en vista previa) queda el boton manual.
  const showManualComplete =
    !isCompleted && lesson.type !== "QUIZ" && lesson.type !== "TEXT" &&
    (isPreview || !hasPlayableVideo || !lesson.durationSeconds);
  const quizHref = `/cursos/${course.id}/${lesson.path}/quiz`;

  return (
    <div className={styles.page}>
      {isPreview && (
        <p className={styles.previewBanner}>
          Vista previa: estás viendo el curso como instructor o administrador.
        </p>
      )}
      <div className={styles.layout}>
        <div className={styles.main}>
          {lesson.type === "VIDEO" && (
            <CourseLessonPlayer
              lessonId={lesson.id}
              videoUrl={lesson.videoUrl}
              startAt={lesson.lastPositionSeconds}
              isCompleted={isCompleted}
              onReachedCompletion={markComplete}
              ariaLabel={`Reproducir ${lesson.title}`}
            />
          )}

          <div className={styles.contentInner}>
            <div className={styles.lessonHeader}>
              <h1 className={styles.lessonTitle}>{lesson.title}</h1>
              <p className={styles.lessonMeta}>{lessonLabel}</p>
            </div>

            {lesson.content && <div className={styles.lessonText}>{lesson.content}</div>}

            {quiz && (
              <CourseModuleCta
                ariaLabel="Quiz de lección"
                iconSrc="/icons/quiz-brain.svg"
                iconWrapClassName={ctaStyles.iconWrapQuiz}
                title={quiz.title}
                description={
                  quiz.description ??
                  `${quiz.questionCount} preguntas. Apruébalo para completar esta lección.`
                }
                href={quizHref}
                ctaLabel={isCompleted && lesson.type === "QUIZ" ? "Repetir quiz" : "Comenzar quiz"}
                inline
              />
            )}

            {lesson.type === "QUIZ" && !quiz && (
              <p className={styles.lessonMeta}>Este quiz todavía no tiene preguntas.</p>
            )}

            <CourseLessonBody lessonId={lesson.id} transcript={transcript} materials={lesson.materials} />

            {isCompleted ? (
              <p className={styles.completedNote}>Lección completada ✓</p>
            ) : showManualComplete ? (
              <button
                type="button"
                className={styles.completeButton}
                onClick={markComplete}
                disabled={isSaving}
              >
                Marcar lección como completada
              </button>
            ) : (
              lesson.type === "VIDEO" && (
                <p className={styles.lessonMeta}>
                  La lección se completa sola al ver el 80% del video.
                </p>
              )
            )}
            {completeError && <p className={styles.completeError}>{completeError}</p>}
          </div>
        </div>

        <CourseLessonSidebar
          courseId={course.id}
          modules={modules}
          exam={exam}
          currentLessonId={lesson.id}
          progress={progress}
        />
      </div>

      <CourseLessonNav
        courseId={course.id}
        previousLesson={previousLesson}
        nextLesson={nextLesson}
        exam={exam}
      />
    </div>
  );
}
