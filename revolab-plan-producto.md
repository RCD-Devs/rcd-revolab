# RevoLab — Análisis de producto/arquitectura y plan por fases

> Fecha: 2026-12-01. Base: revisión completa del código (`develop` @ d6d61a6),
> recorrido en vivo en local (Docker Postgres + `pnpm dev`) con los tres roles,
> y la spec `RevoLab_MVP1_Spec_Completa.md`.
> Objetivo de producto: un "Udemy/Platzi interno" sin pasarela de pago, al que
> luego se le conecta el login de RGC.

## 1. ¿Qué tan lejos estamos de un Udemy/Platzi interno?

La **base técnica está bien**; lo que falta es **producto** (el ciclo de
aprendizaje completo y la operación interna), más una capa de seguridad que
hoy tiene huecos reales.

| Capacidad | Estado | Comentario |
|---|---|---|
| Catálogo, búsqueda, categorías | ✅ básico | Filtros no quedan en la URL; sin valoraciones |
| Ficha del curso | ⚠️ | Funciona, pero con textos fijos falsos ("Especialidad", "Incluye transcripciones") |
| Autoría de curso (instructor) | ⚠️ buena base | Portada, módulos, lecciones, video, materiales, transcripción. Falta: renombrar módulos, tipos de lección reales, vista previa, **quizzes/examen** |
| Evaluaciones | ❌ | No se pueden crear desde la UI; solo existen las del seed |
| Tipos de lección | ❌ | En la práctica solo video. Texto/Documento/Quiz/Herramientas son etiquetas sin comportamiento |
| Reproductor | ⚠️ | `<video>` plano: no reanuda, no marca avance solo, MP4 de máx. 50 MB (≈5–8 min a 720p) |
| Progreso | ⚠️ | 100 % manual ("marcar completada"); se guarda en columna que se desincroniza |
| Inscripción | ⚠️ | Implícita al abrir una lección; "cancelar" se revierte sola |
| Certificados | ⚠️ | Regla incoherente, PDF en bucket público, no verificables |
| "Mi aprendizaje" / continuar | ⚠️ | "Continuar" no navega; menú móvil sin destino |
| Comentarios / Q&A | ⚠️ | A nivel curso; sin respuesta destacada del instructor ni moderación |
| Valoraciones / reseñas | ❌ | — |
| Rutas de aprendizaje | ❌ | Botón "Constructor de Rutas" sin acción |
| **Asignación de cursos obligatorios** | ❌ | Es *el* diferenciador de un LMS interno frente a Udemy |
| **Reportes para RRHH / líderes** | ❌ | Solo 3 métricas agregadas |
| Notificaciones | ❌ | Modelo existe, nada las genera |
| Gestión de catálogo (categorías, áreas) | ❌ | Solo por seed |
| Gamificación (rangos) | ❌ | Modelo sin lógica: nadie asigna rangos |
| Identidad | ⚠️ | Credenciales propias; pasará a login con RGC |

## 2. Decisiones de arquitectura: mantener, cambiar, agregar, eliminar

### Mantener (fueron buenas decisiones)
- **Monolito Next.js + paquete interno `@revolab/backend`** (sin servidor aparte).
  Correcto para un LMS interno de cientos de usuarios. No migrar a Express ni
  separar servicios.
- **Prisma + Postgres (Supabase)**, **R2** para archivos, **Auth.js** (es donde
  se enchufa RGC como un provider más).
- **Capas services/repositories** con permisos en el service (spec §9).
- **Slugs estables** en URLs.

### Cambiar
| Hoy | Propuesta | Por qué | Fase |
|---|---|---|---|
| JWT guarda el rol y dura 30 días; nunca se revalida | El JWT solo identifica; rol y `isActive` se leen de BD en cada request; sesión de 12 h | Desactivar o cambiar rol hoy no tiene efecto. Prerrequisito de RGC | 0 |
| PDF del certificado pre-generado en bucket público | Registro en BD + PDF generado al descargar (+ página pública de verificación) | Los PDF con nombres de personas quedan públicos; se elimina storage | 0 (render) / 2 (verificación) |
| Tres formas de evaluar superpuestas (lección tipo QUIZ, quiz adjunto a lección de video, examen final) | Una sola: **el quiz es un ítem del temario** (como Udemy) + examen final opcional del curso | Simplifica autoría, progreso y la regla de completitud | 1 |
| Tipos VIDEO/DOCUMENT/QUIZ/TOOLS (solo VIDEO funciona) | **VIDEO / TEXTO / QUIZ** reales; los descargables ya son "materiales" | Eliminar tipos que no hacen nada | 1 |
| `Enrollment.progressPercent` almacenado | Calcular al leer | Hoy queda desactualizado al cambiar el temario (spec §6) | 1 |
| Inscripción implícita | Botón "Inscribirme" + inscripción/asignación por admin; DROPPED se respeta | Base para asignaciones obligatorias y reportes | 1–2 |
| Estados DRAFT/REVIEW/PUBLISHED + visibilidad PUBLIC/HIDDEN a medio hacer | Completar: flujo de revisión real (instructor envía, admin aprueba) + ARCHIVED; HIDDEN accesible con el enlace | Hoy REVIEW no tiene flujo y HIDDEN da 404 incluso con el enlace | 2 |
| Video MP4 en R2 con tope de 50 MB | **Decidido:** el video se guarda en R2 y se reproduce en el reproductor propio. Subir el tope (1 GB), reanudar y medir avance | R2 no cobra por reproducir (sin costo de egress); 50 MB no alcanza para un curso real | 1 |
| `prisma migrate deploy` en cada build (incluye Preview) | Solo en builds de producción | Un Preview podía migrar la BD de producción | 0 |

### Agregar
- **Notificaciones in-app**: curso nuevo, certificado emitido, respuesta a comentario, curso aprobado/rechazado (Fase 2).
- **Verificación pública de certificados** (URL por id para LinkedIn) (Fase 2).
- **Q&A por lección** con respuesta del instructor, y **valoraciones** de curso (Fase 4).
- **Recomendaciones por área** (hoy "Recomendado para ti" = los más nuevos) (Fase 4).
- **Tests + CI**: parte en Fase 0 y crece en cada fase.
- **Observabilidad**: errores de producción visibles (Fase 2).

### Completar (decisión: la plataforma debe ser lo más completa posible)
Lo que hoy aparenta existir pero no funciona **se implementa**, no se retira (Fase 2):
rutas de aprendizaje, rangos/gamificación con regla automática, cursos ocultos
(solo con enlace), flujo de revisión antes de publicar, notificaciones y
generación de preguntas con IA.

### Eliminar
- Textos fijos de la ficha del curso y sobras de mocks (se reemplazan por datos reales).
- **Recuperación de contraseña por email**: no construirla; el login pasará a RGC
  y el admin ya puede restablecer contraseñas.
- Rutas de storage local (`/api/media*`) en producción (hecho en Fase 0).

### Para un siguiente MVP (anotado, fuera de este alcance)
- **Asignaciones**: cursos obligatorios por persona o área, con fecha límite.
- **Reportes para RRHH**: avance por persona, área y curso, con exportación CSV.

## 3. Plan por fases

### Fase 0 — Seguridad e integridad ✅ implementada (rama `feature/fase-0-seguridad`, PR a `develop`)
Que nada inseguro ni roto llegue a producción. Sin cambios de producto visibles,
salvo mensajes y confirmaciones.

- [x] 0.1 Sesión revalidada contra BD (`isActive`, rol) en cada `auth()` + sesión de 12 h (`auth.js`, `auth.config.js`)
- [x] 0.2 Contenido solo de cursos publicados, salvo admin/instructor dueño (`ensureCourseAccess`)
- [x] 0.3 Examen solo con 100 % de lecciones; certificado emitido en un único punto: al quedar el curso COMPLETED (también cursos sin examen). Pantalla de resultado ya no promete certificado si no se emitió
- [x] 0.4 Borrar un módulo queda acotado a su curso
- [x] 0.5 Vista "Estudiantes" del instructor (campo `attemptedAt` inexistente)
- [x] 0.6 `/api/media*` solo con `STORAGE_PROVIDER=local`; `media-upload` solo instructor/admin bajo `lessons/`; en producción sin `STORAGE_PROVIDER` se falla en vez de caer a local
- [x] 0.7 Uploads con lista de tipos y tope de tamaño (`validations/upload.js`); el PUT prefirmado de R2 firma `Content-Length`
- [x] 0.8 Certificados: el PDF se genera al descargar desde la BD; migración `pdfKey` opcional
- [x] 0.9 Validación de entradas (curso, lección, usuario, comentario) → 400; el admin no puede quitarse su rol; el editor muestra errores de guardado
- [x] 0.10 `/home` sin cursos publicados; `not-found.js`, `(site)/error.js` y pantalla de acceso denegado con salida; "Continuar" del home navega
- [x] 0.11 Confirmación en borrar módulo/lección/material/curso, desactivar/eliminar usuario, restablecer contraseña, despublicar y cancelar inscripción; selector de área del admin corregido
- [x] 0.12 Seed bloqueado contra BD remota (salvo `SEED_ALLOW_REMOTE=1`) y sin resetear contraseñas; corregidos los `slug` faltantes; migraciones omitidas en Preview (salvo `MIGRATE_ON_PREVIEW=1`)
- [x] 0.13 Lint sin errores; `backend/test/fase0.test.js` (8 tests, `node:test`) + verificación en vivo de los 18 casos que antes fallaban

**Antes de mergear a producción (no verificable en local):**
- Probar la subida de video en un Preview con R2 real (la firma ahora incluye `Content-Length`).
- Definir `STORAGE_PROVIDER` también en Preview (si no, las subidas fallan con error explícito).
- La migración `20261201120000_certificate_pdf_on_demand` es aditiva (solo quita un NOT NULL).
- Tras el deploy: borrar los PDF viejos `certificates/*` del bucket público.
- Las sesiones ya abiertas se revalidan desde la primera request tras el deploy (un usuario desactivado pierde acceso de inmediato); el límite de 12 h aplica a los inicios de sesión nuevos.

### Fase 1 — Ciclo de aprendizaje completo (el "Udemy") ✅ implementada (rama `feature/fase-1-aprendizaje`, sobre Fase 0)
- [x] Regla de certificado única: 100 % de lecciones + examen final aprobado (umbral
      configurable por examen, 80 % por defecto) → certificado siempre. Se eliminó el
      interruptor `autoCertificate`; la migración emite los certificados que faltaban a
      quienes ya habían completado cursos con el interruptor apagado
- [x] **Autoría de quizzes de lección y examen final** en el editor (preguntas, 2–4
      opciones, una correcta, % para aprobar). Guardar reemplaza el quiz completo; un
      examen con intentos de alumnos se puede editar pero no borrar
- [x] Tipos de lección VIDEO / LECTURA / QUIZ (migración: DOCUMENT/TOOLS → TEXT). La
      lectura muestra su texto y se completa al abrirla; el quiz es un ítem del temario
      y se completa al aprobarlo; el video admite texto de apoyo
- [x] Video en R2 con reproductor propio: tope 1 GB, retoma donde quedó, guarda la
      posición y completa la lección solo al ver el 80 % (también validado en el backend)
- [x] Inscripción explícita ("Inscribirme"); "Cancelar inscripción" corta el acceso y
      volver a inscribirse conserva el avance
- [x] Progreso calculado al leer (se eliminó `Enrollment.progressPercent`)
- [x] Navegación: sidebar con todo el temario, "Siguiente" pasa a "Ir al examen final",
      "Continuar" (home y ficha) lleva a la primera lección pendiente, quiz y examen con
      "Pregunta anterior", sin doble envío y con errores visibles
- [x] Editor: tipo al crear lección, renombrar módulos, vista previa del borrador (la
      ficha y las lecciones son visibles para su dueño/admin), lista de lo que falta al
      publicar, el modal de lección ya no se cierra con un click afuera
- [x] Ficha con datos reales (nivel, nº de lecciones, transcripciones, examen,
      certificado), sin pestaña "Quiz" falsa ni secciones vacías; menú móvil funcional
- [x] `backend/test/fase1.test.js` (9 tests) + flujo completo verificado en vivo (19 casos)

**Pendiente de la Fase 1:** revisar visualmente la página de lección en el navegador
(las capturas automáticas fallaron por el navegador, no por la app).

### Fase 2 — Funcionalidades completas ✅ implementada (rama `feature/fase-2-funcionalidades`), salvo IA
- ✅ Rutas de aprendizaje: constructor en `/instructor/rutas` (instructor: las suyas; admin: todas),
  páginas `/rutas` y `/rutas/[id]` con avance por persona y "siguiente paso". Solo admiten cursos
  publicados y públicos; publicar exige 2 cursos.
- ✅ Rangos automáticos por cursos completados (0/1/3/5/8/12/16), nunca bajan, aviso al subir.
  Cursos exclusivos por cualquier rango (reemplaza el antiguo "solo Especialista").
- ✅ Oculto: fuera de catálogo, búsqueda y recomendados; se entra con el enlace.
- ✅ Revisión: el instructor envía, el admin aprueba (publica) o devuelve con motivo; el admin
  publica directo. Archivar: sale del catálogo, los inscritos conservan acceso y certificados.
- ✅ Notificaciones por persona con enlace: revisión, aprobado/devuelto, curso nuevo, certificado,
  rango, Q&A. "Marcar todas" en una llamada.
- ✅ Admin: cola de revisión, listado de cursos usable en móvil, CRUD de categorías y áreas (no
  borra si están en uso), certificados (búsqueda, revocación con motivo), roles en español y sin
  `alert()`.
- ✅ Certificados: verificación pública en `/verificar/[id]` (enlace para LinkedIn); un
  certificado revocado no se descarga ni se re-emite solo.
- ✅ Q&A por lección (pestaña "Preguntas"), valoraciones 1–5 con comentario, recomendados por área.
- ⏳ Generación de preguntas con IA: pendiente de elegir proveedor y clave de API.

### Fase 3 — Login compartido con RGC
- Provider que valida el token firmado por RGC (`iss`, `aud`, `exp` corto, `jti` de un uso)
- Modelo de usuario: `passwordHash` opcional, identificador externo único
- Regla para cuentas en papelera y dominios permitidos
- Pendientes: quiénes son los usuarios de RGC, si conviven ambos logins, quién
  manda en la baja

### Fase 4 — Calidad y pulido
- Accesibilidad completa (teclado, foco, etiquetas) y pulido móvil
- CI con lint + tests en cada PR; un solo camino de deploy; observabilidad
- Dominio propio para R2 (`r2.dev` tiene límite de tráfico y no es para
  producción) y dominio definitivo de la app
- Actualizar Prisma 5 → versión actual

### Siguiente MVP
- Asignaciones obligatorias con fecha límite y reportes para RRHH

## 4. Decisiones

| Tema | Decisión |
|---|---|
| Funciones que hoy no funcionan | Se implementan todas (Fase 2) |
| Video | R2 + reproductor propio (R2 no cobra egress) |
| Regla de certificado | 100 % de lecciones + examen final ≥ umbral (80 % por defecto); siempre se emite |
| Asignaciones y reportes RRHH | Siguiente MVP |
| Recuperación de contraseña | No construir; RGC + reset por admin |
| ¿Instructor puede borrar sus cursos? (spec: solo admin) | Puede borrar los suyos solo si no tienen alumnos ni certificados; si los tienen, se archivan (Fase 2) |
| Regla de rangos | Por cursos completados: 0/1/3/5/8/12/16; nunca bajan |
| Publicación | Instructor envía a revisión; admin aprueba o devuelve con motivo |
