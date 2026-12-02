"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import InstructorLessonEditorModal from "./instructor-lesson-editor-modal";
import InstructorQuizEditor from "./instructor-quiz-editor";
import modalStyles from "./instructor-lesson-editor-modal.module.css";
import styles from "./instructor-course-editor.module.css";

const instructorCourseSteps = [
  { id: "basic", label: "Información Básica", viewTitle: "Información Básica", icon: "/icons/instructor-step-info.svg" },
  { id: "content", label: "Contenido y Módulos", viewTitle: "Contenido del Curso", icon: "/icons/instructor-step-content.svg" },
  { id: "rules", label: "Reglas y Publicación", viewTitle: "Reglas y Publicación", icon: "/icons/instructor-step-rules.svg" },
];

const COURSE_STATUS_LABELS = {
  DRAFT: "Borrador",
  REVIEW: "En revisión",
  PUBLISHED: "Publicado",
  ARCHIVED: "Archivado",
};

const instructorLevelOptions = ["Fundamentos", "Nivel Intermedio", "Nivel Avanzado"];

const instructorVisibilityOptions = [
  { id: "PUBLIC", label: "Público (Catálogo General)" },
  { id: "HIDDEN", label: "Oculto (Solo con enlace)" },
];

const LESSON_TYPE_LABELS = { VIDEO: "Video", TEXT: "Lectura", QUIZ: "Quiz" };

// Que le falta a una leccion segun su tipo (mismas reglas que el backend al
// publicar). null = lista.
function lessonMissing(lesson) {
  if (lesson.type === "QUIZ") return lesson.quiz?.questionCount ? null : "Sin preguntas";
  if (lesson.type === "TEXT") return lesson.content?.trim() ? null : "Falta texto";
  return lesson.videoUrl || lesson.content?.trim() ? null : "Falta video o texto";
}

function ListField({ label, hint, items, onChange, placeholder, emptyHint }) {
  const [draftValue, setDraftValue] = useState("");

  function addItem() {
    const value = draftValue.trim();
    if (!value) return;
    onChange([...items, value]);
    setDraftValue("");
  }

  return (
    <div className={styles.field}>
      <span className={styles.label}>{label}</span>
      {hint && <span className={styles.uploadHint}>{hint}</span>}

      {items.length > 0 ? (
        <ul className={styles.listItems}>
          {items.map((item, index) => (
            <li key={index} className={styles.listItem}>
              <span className={styles.listItemText}>{item}</span>
              <button
                type="button"
                className={styles.listItemDelete}
                onClick={() => onChange(items.filter((_, i) => i !== index))}
                aria-label="Eliminar"
              >
                <Image src="/icons/instructor-trash.svg" alt="" width={14} height={14} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.moduleEmpty}>{emptyHint}</p>
      )}

      <div className={styles.lessonActions}>
        <input
          type="text"
          value={draftValue}
          onChange={(event) => setDraftValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              addItem();
            }
          }}
          placeholder={placeholder}
          className={styles.input}
        />
        <button
          type="button"
          className={`${styles.lessonAction} ${styles.lessonAction_teal}`}
          onClick={addItem}
        >
          + Agregar
        </button>
      </div>
    </div>
  );
}

const TOOL_EMOJI_OPTIONS = [
  "🛠️", "⚙️", "💻", "🖥️", "📱", "🎨",
  "📊", "📈", "📉", "🚀", "🔧", "🧩",
  "🌐", "💡", "🔗", "📐", "🔬", "🧠",
  "📷", "🎬", "🎧", "📝", "🗂️", "🧮",
];

function ToolEmojiPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <div className={styles.dropdownWrap} ref={wrapRef}>
      <button
        type="button"
        className={`${styles.dropdownTrigger} ${styles.emojiTrigger} ${open ? styles.dropdownTriggerOpen : ""}`}
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label="Elegir ícono de la herramienta"
      >
        <span>{value}</span>
        <Image
          src="/icons/chevron-down.svg"
          alt=""
          width={10}
          height={10}
          className={styles.dropdownChevron}
        />
      </button>
      {open && (
        <div className={styles.emojiGrid} role="listbox" aria-label="Íconos disponibles">
          {TOOL_EMOJI_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              role="option"
              aria-selected={option === value}
              className={`${styles.emojiOption} ${option === value ? styles.emojiOptionActive : ""}`}
              onClick={() => {
                onChange(option);
                setOpen(false);
              }}
            >
              {option}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ToolsField({ items, onChange }) {
  const [emoji, setEmoji] = useState(TOOL_EMOJI_OPTIONS[0]);
  const [name, setName] = useState("");

  function addTool() {
    if (!name.trim()) return;
    onChange([...items, { emoji, name: name.trim() }]);
    setEmoji(TOOL_EMOJI_OPTIONS[0]);
    setName("");
  }

  return (
    <div className={styles.field}>
      <span className={styles.label}>Herramientas que dominarás</span>

      {items.length > 0 ? (
        <ul className={styles.listItems}>
          {items.map((tool, index) => (
            <li key={index} className={styles.listItem}>
              <span className={styles.listItemText}>
                {tool.emoji} {tool.name}
              </span>
              <button
                type="button"
                className={styles.listItemDelete}
                onClick={() => onChange(items.filter((_, i) => i !== index))}
                aria-label="Eliminar"
              >
                <Image src="/icons/instructor-trash.svg" alt="" width={14} height={14} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.moduleEmpty}>Aún no agregas herramientas.</p>
      )}

      <div className={styles.lessonActions}>
        <ToolEmojiPicker value={emoji} onChange={setEmoji} />
        <input
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              addTool();
            }
          }}
          placeholder="Nombre de la herramienta"
          className={styles.input}
        />
        <button
          type="button"
          className={`${styles.lessonAction} ${styles.lessonAction_teal}`}
          onClick={addTool}
        >
          + Agregar
        </button>
      </div>
    </div>
  );
}

function StepBasic({
  draft,
  onChange,
  departments,
  categories,
  onCoverUpload,
  isUploadingCover,
  coverError,
  onContinue,
  continueError,
}) {
  return (
    <div className={styles.stepForm}>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="course-title">
          Título del Curso
        </label>
        <input
          id="course-title"
          type="text"
          value={draft.title}
          onChange={(event) => onChange({ title: event.target.value })}
          placeholder="Growth Hacking Avanzado"
          className={styles.input}
        />
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="course-description">
          Descripción Breve
        </label>
        <textarea
          id="course-description"
          value={draft.description}
          onChange={(event) => onChange({ description: event.target.value })}
          placeholder="Escribe un resumen atractivo para la tarjeta del curso..."
          className={styles.textarea}
          rows={4}
        />
      </div>

      <div className={styles.field}>
        <span className={styles.label}>Portada del Curso</span>
        {draft.coverImageUrl && (
          <Image
            src={draft.coverImageUrl}
            alt=""
            width={320}
            height={180}
            className={styles.uploadPreview}
          />
        )}
        <label
          className={`${styles.uploadZone} ${draft.coverImageUrl ? styles.uploadZoneCompact : ""}`}
        >
          <input
            type="file"
            accept="image/*"
            className={styles.uploadInput}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onCoverUpload(file);
            }}
            disabled={isUploadingCover}
          />
          {!draft.coverImageUrl && (
            <Image src="/icons/instructor-upload.svg" alt="" width={40} height={40} />
          )}
          <span className={styles.uploadTitle}>
            {isUploadingCover
              ? "Subiendo..."
              : draft.coverImageUrl
                ? "Reemplazar portada"
                : "Sube una imagen o arrástrala aquí"}
          </span>
          {!draft.coverImageUrl && (
            <span className={styles.uploadHint}>1920x1080px (Recomendado)</span>
          )}
        </label>
        {coverError && <p className={styles.stepError}>{coverError}</p>}
      </div>

      <div className={styles.formSection}>
        <div className={styles.formSectionHeader}>
          <h3 className={styles.rulesHeading}>Clasificación</h3>
          <p className={styles.rulesHint}>Así aparece el curso en el catálogo y en los filtros de búsqueda.</p>
        </div>

        <div className={styles.fieldRow}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="course-area">
              Área
            </label>
            <div className={styles.selectWrap}>
              <select
                id="course-area"
                value={draft.departmentId ?? ""}
                onChange={(event) => onChange({ departmentId: event.target.value })}
                className={styles.select}
              >
                <option value="">Selecciona un área</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.label}
                  </option>
                ))}
              </select>
              <Image src="/icons/chevron-down.svg" alt="" width={10} height={10} className={styles.selectIcon} />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="course-category">
              Categoría
            </label>
            <div className={styles.selectWrap}>
              <select
                id="course-category"
                value={draft.categoryId ?? ""}
                onChange={(event) => onChange({ categoryId: event.target.value })}
                className={styles.select}
              >
                <option value="">Selecciona una categoría</option>
                {categories.map((category) => (
                  <option key={category.categoryId} value={category.categoryId}>
                    {category.label}
                  </option>
                ))}
              </select>
              <Image src="/icons/chevron-down.svg" alt="" width={10} height={10} className={styles.selectIcon} />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="course-level">
              Nivel
            </label>
            <div className={styles.selectWrap}>
              <select
                id="course-level"
                value={draft.level ?? ""}
                onChange={(event) => onChange({ level: event.target.value })}
                className={styles.select}
              >
                <option value="">Selecciona un nivel</option>
                {instructorLevelOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
              <Image src="/icons/chevron-down.svg" alt="" width={10} height={10} className={styles.selectIcon} />
            </div>
          </div>
        </div>
      </div>

      <div className={styles.formSection}>
        <div className={styles.formSectionHeader}>
          <h3 className={styles.rulesHeading}>Contenido de la página del curso</h3>
          <p className={styles.rulesHint}>
            Esto es lo que ven los estudiantes en la página del curso, antes de inscribirse.
          </p>
        </div>

        <ListField
          label="Acerca de este curso"
          hint="Cada elemento que agregues es un párrafo de la sección 'Acerca de este curso'."
          items={draft.about}
          onChange={(about) => onChange({ about })}
          placeholder="Escribe un párrafo y presiona Agregar"
          emptyHint="Aún no agregas párrafos."
        />

        <ListField
          label="Lo que aprenderás"
          hint="Cada elemento es un punto de la lista de resultados de aprendizaje."
          items={draft.learningOutcomes}
          onChange={(learningOutcomes) => onChange({ learningOutcomes })}
          placeholder="Ej: Diseñar un embudo de conversión completo"
          emptyHint="Aún no agregas resultados de aprendizaje."
        />

        <ToolsField items={draft.tools} onChange={(tools) => onChange({ tools })} />
      </div>

      {continueError && <p className={styles.stepError}>{continueError}</p>}
      <button type="button" className={styles.continueButton} onClick={onContinue}>
        Continuar
      </button>
    </div>
  );
}

function ReorderButtons({ onMoveUp, onMoveDown, isFirst, isLast, itemLabel }) {
  return (
    <div className={styles.reorderGroup}>
      <button
        type="button"
        className={styles.reorderButton}
        onClick={onMoveUp}
        disabled={isFirst}
        aria-label={`Subir ${itemLabel}`}
      >
        <Image
          src="/icons/chevron-down.svg"
          alt=""
          width={10}
          height={10}
          className={styles.reorderIconUp}
        />
      </button>
      <button
        type="button"
        className={styles.reorderButton}
        onClick={onMoveDown}
        disabled={isLast}
        aria-label={`Bajar ${itemLabel}`}
      >
        <Image src="/icons/chevron-down.svg" alt="" width={10} height={10} />
      </button>
    </div>
  );
}

function LessonRow({ lesson, onClick, onDelete, onMoveUp, onMoveDown, isFirst, isLast }) {
  const missing = lessonMissing(lesson);

  return (
    <div className={styles.lessonRow}>
      <ReorderButtons
        onMoveUp={onMoveUp}
        onMoveDown={onMoveDown}
        isFirst={isFirst}
        isLast={isLast}
        itemLabel={`lección "${lesson.title}"`}
      />
      <button type="button" className={styles.lessonRowMain} onClick={onClick}>
        <span className={styles.lessonTitle}>{lesson.title}</span>
        {missing && <span className={styles.lessonMissing}>{missing}</span>}
        <span className={styles.lessonType}>{LESSON_TYPE_LABELS[lesson.type] ?? lesson.type}</span>
        <Image src="/icons/instructor-edit.svg" alt="" width={14} height={14} />
      </button>
      <button
        type="button"
        className={styles.lessonDelete}
        onClick={onDelete}
        aria-label={`Eliminar ${lesson.title}`}
      >
        <Image src="/icons/instructor-trash.svg" alt="" width={14} height={14} />
      </button>
    </div>
  );
}

function ModuleCard({
  module,
  onRenameModule,
  onAddLesson,
  onDeleteModule,
  onLessonClick,
  onDeleteLesson,
  onMoveModule,
  onMoveLesson,
  isFirst,
  isLast,
}) {
  const [newLessonTitle, setNewLessonTitle] = useState("");
  const [newLessonType, setNewLessonType] = useState("VIDEO");
  const [titleDraft, setTitleDraft] = useState(module.title);

  function commitTitle() {
    const value = titleDraft.trim();
    if (!value || value === module.title) {
      setTitleDraft(module.title);
      return;
    }
    onRenameModule(module.id, value);
  }

  return (
    <article className={styles.moduleCard}>
      <header className={styles.moduleHeader}>
        <ReorderButtons
          onMoveUp={() => onMoveModule("up")}
          onMoveDown={() => onMoveModule("down")}
          isFirst={isFirst}
          isLast={isLast}
          itemLabel={`módulo "${module.title}"`}
        />
        <input
          className={styles.moduleTitleInput}
          value={titleDraft}
          aria-label="Nombre del módulo"
          onChange={(event) => setTitleDraft(event.target.value)}
          onBlur={commitTitle}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
        <button
          type="button"
          className={styles.moduleDelete}
          onClick={() => onDeleteModule(module.id)}
          aria-label={`Eliminar ${module.title}`}
        >
          <Image src="/icons/instructor-trash.svg" alt="" width={16} height={16} />
        </button>
      </header>

      <div className={styles.moduleBody}>
        {module.lessons.length > 0 ? (
          module.lessons.map((lesson, lessonIndex) => (
            <LessonRow
              key={lesson.id}
              lesson={lesson}
              onClick={() => onLessonClick(module.id, lesson)}
              onDelete={() => onDeleteLesson(module.id, lesson.id)}
              onMoveUp={() => onMoveLesson(module.id, lesson.id, "up")}
              onMoveDown={() => onMoveLesson(module.id, lesson.id, "down")}
              isFirst={lessonIndex === 0}
              isLast={lessonIndex === module.lessons.length - 1}
            />
          ))
        ) : (
          <div className={styles.moduleEmpty}>Módulo vacío. Agrega lecciones.</div>
        )}

        <div className={styles.lessonActions}>
          <input
            type="text"
            value={newLessonTitle}
            onChange={(event) => setNewLessonTitle(event.target.value)}
            placeholder="Título de la nueva lección"
            className={styles.input}
          />
          <select
            value={newLessonType}
            onChange={(event) => setNewLessonType(event.target.value)}
            className={styles.select}
            aria-label="Tipo de la nueva lección"
          >
            {Object.entries(LESSON_TYPE_LABELS).map(([type, label]) => (
              <option key={type} value={type}>
                {label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={styles.lessonAction}
            onClick={() => {
              if (!newLessonTitle.trim()) return;
              onAddLesson(module.id, newLessonTitle.trim(), newLessonType);
              setNewLessonTitle("");
            }}
          >
            + Agregar lección
          </button>
        </div>
      </div>
    </article>
  );
}

function StepContent({
  viewTitle,
  modules,
  finalExam,
  onEditExam,
  onRenameModule,
  onAddModule,
  onAddLesson,
  onDeleteModule,
  onLessonClick,
  onDeleteLesson,
  onMoveModule,
  onMoveLesson,
  onNext,
  nextErrors,
}) {
  return (
    <div className={styles.stepContent}>
      <div className={styles.contentHeader}>
        <h2 className={styles.stepTitle}>{viewTitle}</h2>
        <button type="button" className={styles.addModuleButton} onClick={onAddModule}>
          <Image src="/icons/instructor-add-module.svg" alt="" width={16} height={16} />
          Agregar Módulo
        </button>
      </div>

      {nextErrors.length > 0 && (
        <ul className={styles.stepErrorList}>
          {nextErrors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}

      <div className={styles.moduleList}>
        {modules.map((module, moduleIndex) => (
          <ModuleCard
            key={module.id}
            module={module}
            onRenameModule={onRenameModule}
            onAddLesson={onAddLesson}
            onDeleteModule={onDeleteModule}
            onLessonClick={onLessonClick}
            onDeleteLesson={onDeleteLesson}
            onMoveModule={(direction) => onMoveModule(module.id, direction)}
            onMoveLesson={onMoveLesson}
            isFirst={moduleIndex === 0}
            isLast={moduleIndex === modules.length - 1}
          />
        ))}
        {modules.length === 0 && (
          <p className={styles.moduleEmpty}>Aún no hay módulos. Agrega el primero.</p>
        )}
      </div>

      <article className={styles.moduleCard}>
        <header className={styles.moduleHeader}>
          <span className={styles.moduleTitleInput}>Examen final (opcional)</span>
        </header>
        <div className={styles.moduleBody}>
          <p className={styles.moduleEmpty}>
            {finalExam
              ? `${finalExam.questionCount} preguntas · se aprueba con ${finalExam.passThreshold}%. El certificado se emite al completar todas las lecciones y aprobar este examen.`
              : "Sin examen final: el certificado se emite al completar todas las lecciones."}
          </p>
          <button type="button" className={styles.lessonAction} onClick={onEditExam}>
            {finalExam ? "Editar examen final" : "+ Crear examen final"}
          </button>
        </div>
      </article>

      <button type="button" className={styles.continueButton} onClick={onNext}>
        Siguiente
      </button>
    </div>
  );
}

function StepRules({ draft, onChange, ranks }) {
  return (
    <div className={styles.rulesPanel}>
      <section className={styles.rulesSection}>
        <h3 className={styles.rulesHeading}>Visibilidad del Curso</h3>
        <div className={styles.radioGroup}>
          {instructorVisibilityOptions.map((option) => (
            <label key={option.id} className={styles.radioLabel}>
              <input
                type="radio"
                name="visibility"
                value={option.id}
                checked={draft.visibility === option.id}
                onChange={() => onChange({ visibility: option.id })}
                className={styles.radioInput}
              />
              <span className={styles.radioControl} aria-hidden="true" />
              {option.label}
            </label>
          ))}
        </div>
      </section>

      <section className={styles.rulesSection}>
        <h3 className={styles.rulesHeading}>Requisitos de Inscripción</h3>
        <div className={styles.selectWrap}>
          <select
            value={draft.requiredRankId ?? ""}
            onChange={(event) => onChange({ requiredRankId: event.target.value })}
            className={styles.select}
            aria-label="Rango requerido para inscribirse"
          >
            <option value="">Abierto a todos</option>
            {ranks
              .filter((rank) => rank.minCompletedCourses > 0)
              .map((rank) => (
                <option key={rank.id} value={rank.id}>
                  Exclusivo: {rank.title} o superior ({rank.minCompletedCourses}+ cursos completados)
                </option>
              ))}
          </select>
        </div>
      </section>

      <section className={styles.rulesSection}>
        <h3 className={styles.rulesHeading}>Certificación</h3>
        <p className={styles.checkboxHint}>
          Todos los cursos entregan certificado: se emite automáticamente al completar el 100% de
          las lecciones y, si el curso tiene examen final, al aprobarlo con el puntaje configurado.
        </p>
      </section>
    </div>
  );
}

const EMPTY_DRAFT = {
  title: "",
  description: "",
  departmentId: "",
  categoryId: "",
  level: "",
  coverImageUrl: null,
  about: [],
  learningOutcomes: [],
  tools: [],
  visibility: "PUBLIC",
  requiredRankId: "",
  status: "DRAFT",
  reviewNote: null,
  finalExam: null,
  modules: [],
};

export default function InstructorCourseEditorContent({ courseId, isNew = false }) {
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";
  const [ranks, setRanks] = useState([]);
  const [activeStep, setActiveStep] = useState("basic");
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [id, setId] = useState(isNew ? null : courseId);
  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [coverError, setCoverError] = useState("");
  const [basicError, setBasicError] = useState("");
  const [contentErrors, setContentErrors] = useState([]);
  const [editingLesson, setEditingLesson] = useState(null);
  const [isEditingExam, setIsEditingExam] = useState(false);
  const [publishErrors, setPublishErrors] = useState([]);

  useEffect(() => {
    fetch("/api/departments")
      .then((res) => res.json())
      .then((data) => setDepartments(data.departments ?? []))
      .catch(() => setDepartments([]));

    fetch("/api/categories")
      .then((res) => res.json())
      .then((data) => setCategories(data.categories ?? []))
      .catch(() => setCategories([]));

    fetch("/api/ranks")
      .then((res) => res.json())
      .then((data) => setRanks(data.ranks ?? []))
      .catch(() => setRanks([]));
  }, []);

  useEffect(() => {
    if (isNew || !id) return;
    fetch(`/api/instructor/courses/${id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.course) setDraft({ ...EMPTY_DRAFT, ...data.course });
      });
  }, [id, isNew]);

  const updateDraft = (changes) => {
    setDraft((current) => ({ ...current, ...changes }));
    setIsDirty(true);
  };

  async function ensureCourseExists() {
    if (id) return id;
    const response = await fetch("/api/instructor/courses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: draft.title || "Nuevo curso", description: draft.description }),
    });
    const data = await response.json();
    const newId = data.course.id;
    setId(newId);
    return newId;
  }

  // La URL solo se sincroniza aca (tras guardar), nunca dentro de
  // ensureCourseExists: navegar a /editar/[id] desmonta este componente
  // (son rutas distintas), y si eso ocurre a mitad de una subida (portada,
  // video, etc.) la actualizacion de estado se pierde porque apunta a una
  // instancia ya desmontada. Ver bug: la portada se subia pero no se veia.
  // Devuelve true si guardo. Antes ignoraba la respuesta y mostraba
  // "Guardado" aunque el servidor rechazara los cambios.
  async function handleSave() {
    setIsSaving(true);
    setSaveError("");
    try {
      const currentId = await ensureCourseExists();
      const response = await fetch(`/api/instructor/courses/${currentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draft.title,
          description: draft.description,
          departmentId: draft.departmentId || undefined,
          categoryId: draft.categoryId || undefined,
          level: draft.level || undefined,
          about: draft.about,
          learningOutcomes: draft.learningOutcomes,
          tools: draft.tools,
          visibility: draft.visibility,
          requiredRankId: draft.requiredRankId || "",
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setSaveError(data.error ?? "No se pudieron guardar los cambios.");
        return false;
      }
      setIsDirty(false);
      if (isNew) router.replace(`/instructor/cursos/${currentId}/editar`);
      return true;
    } catch {
      setSaveError("No se pudieron guardar los cambios.");
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function handlePublish() {
    if (!(await handleSave())) return;
    const currentId = await ensureCourseExists();
    const response = await fetch(`/api/instructor/courses/${currentId}/publish`, { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setSaveError(data.error ?? "No se pudo publicar el curso.");
      setPublishErrors(data.errors ?? []);
      return;
    }
    setPublishErrors([]);
    // Un instructor lo envia a revision: se queda en el editor viendo el estado.
    if (data.course?.status === "REVIEW") {
      setDraft((current) => ({ ...current, status: "REVIEW", reviewNote: null }));
      return;
    }
    router.push("/instructor");
  }

  async function handleArchive(archived) {
    const question = archived
      ? "¿Archivar el curso? Sale del catálogo y nadie nuevo podrá inscribirse; quienes ya lo toman conservan el acceso."
      : "¿Volver a publicar el curso en el catálogo?";
    if (!window.confirm(question)) return;
    const response = await fetch(`/api/instructor/courses/${id}/archive`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ archived }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setSaveError(data.error ?? "No se pudo cambiar el estado del curso.");
      return;
    }
    setDraft((current) => ({ ...current, status: data.course.status }));
  }

  async function handleCoverUpload(file) {
    setIsUploadingCover(true);
    setCoverError("");
    try {
      const currentId = await ensureCourseExists();
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch(`/api/instructor/courses/${currentId}/cover`, {
        method: "POST",
        body: formData,
      });

      let data = null;
      try {
        data = await response.json();
      } catch {
        // Respuesta no-JSON (ej. 413 de la plataforma): sin este catch,
        // response.json() tira y el error queda silencioso.
      }

      if (!response.ok || !data?.coverImageUrl) {
        setCoverError(
          response.status === 413
            ? "La imagen pesa demasiado para subirla así."
            : data?.error || `No se pudo subir la portada (error ${response.status}).`,
        );
        return;
      }
      updateDraft({ coverImageUrl: data.coverImageUrl });
    } catch {
      setCoverError("No se pudo subir la portada. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setIsUploadingCover(false);
    }
  }

  async function handleAddModule() {
    const currentId = await ensureCourseExists();
    const response = await fetch(`/api/instructor/courses/${currentId}/modules`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const data = await response.json();
    setDraft((current) => ({
      ...current,
      modules: [...current.modules, { ...data.module, lessons: [] }],
    }));
  }

  async function handleAddLesson(moduleId, title, type = "VIDEO") {
    const currentId = await ensureCourseExists();
    const response = await fetch(
      `/api/instructor/courses/${currentId}/modules/${moduleId}/lessons`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, type }),
      },
    );
    const data = await response.json();
    const newLesson = { content: null, videoUrl: null, materials: [], quiz: null, ...data.lesson };
    setDraft((current) => ({
      ...current,
      modules: current.modules.map((moduleItem) =>
        moduleItem.id === moduleId
          ? { ...moduleItem, lessons: [...moduleItem.lessons, newLesson] }
          : moduleItem,
      ),
    }));
  }

  async function handleRenameModule(moduleId, title) {
    const currentId = await ensureCourseExists();
    const response = await fetch(`/api/instructor/courses/${currentId}/modules/${moduleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (!response.ok) {
      setSaveError("No se pudo renombrar el módulo.");
      return;
    }
    setDraft((current) => ({
      ...current,
      modules: current.modules.map((moduleItem) =>
        moduleItem.id === moduleId ? { ...moduleItem, title } : moduleItem,
      ),
    }));
  }

  async function handleDeleteExam() {
    if (!window.confirm("¿Eliminar el examen final?")) return;
    const currentId = await ensureCourseExists();
    const response = await fetch(`/api/instructor/courses/${currentId}/exam`, { method: "DELETE" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setSaveError(data.error ?? "No se pudo eliminar el examen.");
      return;
    }
    setDraft((current) => ({ ...current, finalExam: null }));
    setIsEditingExam(false);
  }

  async function openExamEditor() {
    await ensureCourseExists();
    setIsEditingExam(true);
  }

  async function handleDeleteModule(moduleId) {
    if (!window.confirm("¿Eliminar este módulo con todas sus lecciones, videos y materiales? No se puede deshacer.")) return;
    const currentId = await ensureCourseExists();
    const response = await fetch(`/api/instructor/courses/${currentId}/modules/${moduleId}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      setSaveError("No se pudo eliminar el módulo.");
      return;
    }
    setDraft((current) => ({
      ...current,
      modules: current.modules.filter((moduleItem) => moduleItem.id !== moduleId),
    }));
  }

  async function handleDeleteLesson(moduleId, lessonId) {
    if (!window.confirm("¿Eliminar esta lección con su video y materiales? No se puede deshacer.")) return;
    const response = await fetch(`/api/instructor/lessons/${lessonId}`, { method: "DELETE" });
    if (!response.ok) {
      setSaveError("No se pudo eliminar la lección.");
      return;
    }
    setDraft((current) => ({
      ...current,
      modules: current.modules.map((moduleItem) =>
        moduleItem.id === moduleId
          ? { ...moduleItem, lessons: moduleItem.lessons.filter((lesson) => lesson.id !== lessonId) }
          : moduleItem,
      ),
    }));
  }

  function swapByIndex(list, id, direction) {
    const index = list.findIndex((item) => item.id === id);
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (index === -1 || targetIndex < 0 || targetIndex >= list.length) return list;
    const next = [...list];
    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    return next;
  }

  async function handleMoveModule(moduleId, direction) {
    const currentId = await ensureCourseExists();
    const response = await fetch(`/api/instructor/courses/${currentId}/modules/${moduleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ direction }),
    });
    const data = await response.json();
    if (!data.moved) return;
    setDraft((current) => ({ ...current, modules: swapByIndex(current.modules, moduleId, direction) }));
  }

  async function handleMoveLesson(moduleId, lessonId, direction) {
    const response = await fetch(`/api/instructor/lessons/${lessonId}/reorder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ direction }),
    });
    const data = await response.json();
    if (!data.moved) return;
    setDraft((current) => ({
      ...current,
      modules: current.modules.map((moduleItem) =>
        moduleItem.id === moduleId
          ? { ...moduleItem, lessons: swapByIndex(moduleItem.lessons, lessonId, direction) }
          : moduleItem,
      ),
    }));
  }

  function handleLessonUpdated(lessonId, changes) {
    setDraft((current) => ({
      ...current,
      modules: current.modules.map((moduleItem) => ({
        ...moduleItem,
        lessons: moduleItem.lessons.map((lesson) =>
          lesson.id === lessonId ? { ...lesson, ...changes } : lesson,
        ),
      })),
    }));
  }

  async function handleContinueToContent() {
    if (!draft.title.trim()) {
      setBasicError("Ingresa un título para el curso antes de continuar.");
      return;
    }
    setBasicError("");
    await handleSave();
    setActiveStep("content");
  }

  function handleNextToRules() {
    const errors = [];
    if (draft.modules.length === 0) {
      errors.push("Agrega al menos un módulo.");
    }
    draft.modules.forEach((moduleItem, moduleIndex) => {
      if (moduleItem.lessons.length === 0) {
        errors.push(`El módulo ${moduleIndex + 1} ("${moduleItem.title}") no tiene lecciones.`);
        return;
      }
      moduleItem.lessons.forEach((lesson) => {
        const missing = lessonMissing(lesson);
        if (missing) errors.push(`"${lesson.title}": ${missing.toLowerCase()}.`);
      });
    });

    setContentErrors(errors);
    if (errors.length === 0) setActiveStep("rules");
  }

  const activeStepMeta = instructorCourseSteps.find((step) => step.id === activeStep);
  const displayTitle = draft.title || "Nuevo Curso";

  return (
    <div className={styles.page}>
      <div className={styles.subheader}>
        <Link href="/instructor" className={styles.subheaderBack}>
          <Image src="/icons/chevron-left.svg" alt="" width={24} height={24} />
          <div className={styles.subheaderCopy}>
            <h1 className={styles.subheaderTitle}>{displayTitle}</h1>
            <p className={styles.subheaderSubtitle}>
              {COURSE_STATUS_LABELS[draft.status] ?? "Borrador"} ·{" "}
              {saveError || (isDirty ? "Cambios sin guardar" : "Guardado")}
            </p>
          </div>
        </Link>

        <div className={styles.subheaderActions}>
          {id && (
            <Link href={`/cursos/${id}`} target="_blank" className={styles.saveButton}>
              Vista previa
            </Link>
          )}
          <button type="button" className={styles.saveButton} onClick={handleSave} disabled={isSaving}>
            <Image src="/icons/instructor-save.svg" alt="" width={16} height={16} />
            Guardar
          </button>
          {(draft.status === "DRAFT" || (draft.status === "REVIEW" && isAdmin)) && (
            <button type="button" className={styles.publishButton} onClick={handlePublish} disabled={isSaving}>
              <Image src="/icons/instructor-publish.svg" alt="" width={16} height={16} />
              {isAdmin ? "Publicar" : "Enviar a revisión"}
            </button>
          )}
          {draft.status === "PUBLISHED" && id && (
            <button type="button" className={styles.saveButton} onClick={() => handleArchive(true)}>
              Archivar
            </button>
          )}
          {draft.status === "ARCHIVED" && id && (
            <button type="button" className={styles.publishButton} onClick={() => handleArchive(false)}>
              Volver a publicar
            </button>
          )}
        </div>
      </div>

      {draft.status === "REVIEW" && (
        <p className={styles.statusNote} role="status">
          Enviado a revisión: un administrador lo aprobará o te dirá qué ajustar. Puedes seguir
          editándolo mientras tanto.
        </p>
      )}
      {draft.status === "DRAFT" && draft.reviewNote && (
        <p className={styles.stepErrorList} role="alert" style={{ paddingLeft: 16 }}>
          Un administrador devolvió este curso: {draft.reviewNote}
        </p>
      )}

      {publishErrors.length > 0 && (
        <ul className={styles.stepErrorList} role="alert">
          {publishErrors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}

      <div className={styles.editorLayout}>
        <aside className={styles.sidebar} aria-label="Pasos del curso">
          <nav className={styles.stepNav}>
            {instructorCourseSteps.map((step) => (
              <button
                key={step.id}
                type="button"
                className={`${styles.stepNavItem} ${
                  activeStep === step.id ? styles.stepNavItemActive : ""
                }`}
                aria-current={activeStep === step.id ? "step" : undefined}
                onClick={() => setActiveStep(step.id)}
              >
                <Image src={step.icon} alt="" width={16} height={16} className={styles.stepNavIcon} />
                {step.label}
              </button>
            ))}
          </nav>
        </aside>

        <main className={styles.main} key={activeStep}>
          {activeStep === "basic" && (
            <>
              <h2 className={styles.stepTitle}>{activeStepMeta?.viewTitle}</h2>
              <StepBasic
                draft={draft}
                onChange={updateDraft}
                departments={departments}
                categories={categories}
                onCoverUpload={handleCoverUpload}
                isUploadingCover={isUploadingCover}
                coverError={coverError}
                onContinue={handleContinueToContent}
                continueError={basicError}
              />
            </>
          )}

          {activeStep === "content" && (
            <StepContent
              viewTitle={activeStepMeta?.viewTitle}
              modules={draft.modules}
              finalExam={draft.finalExam}
              onEditExam={openExamEditor}
              onRenameModule={handleRenameModule}
              onAddModule={handleAddModule}
              onAddLesson={handleAddLesson}
              onDeleteModule={handleDeleteModule}
              onLessonClick={(moduleId, lesson) => setEditingLesson({ moduleId, lesson })}
              onDeleteLesson={handleDeleteLesson}
              onMoveModule={handleMoveModule}
              onMoveLesson={handleMoveLesson}
              onNext={handleNextToRules}
              nextErrors={contentErrors}
            />
          )}

          {activeStep === "rules" && (
            <>
              <h2 className={styles.stepTitle}>{activeStepMeta?.viewTitle}</h2>
              <StepRules draft={draft} onChange={updateDraft} ranks={ranks} />
            </>
          )}
        </main>
      </div>

      {isEditingExam && id && (
        <div className={modalStyles.overlay} role="presentation">
          <div className={modalStyles.modal} role="dialog" aria-modal="true" aria-labelledby="exam-editor-title">
            <h3 id="exam-editor-title" className={modalStyles.title}>
              Examen final
            </h3>
            <InstructorQuizEditor
              endpoint={`/api/instructor/courses/${id}/exam`}
              defaultTitle="Examen final"
              onSaved={(finalExam) => setDraft((current) => ({ ...current, finalExam }))}
            />
            {draft.finalExam && (
              <button type="button" className={modalStyles.cancelLink} onClick={handleDeleteExam}>
                Eliminar examen final
              </button>
            )}
            <button type="button" className={modalStyles.cancelLink} onClick={() => setIsEditingExam(false)}>
              Cerrar
            </button>
          </div>
        </div>
      )}

      {editingLesson && (
        <InstructorLessonEditorModal
          lesson={editingLesson.lesson}
          onClose={() => setEditingLesson(null)}
          onLessonUpdated={handleLessonUpdated}
        />
      )}
    </div>
  );
}
