// Seed inicial de RevoLab: categorías de catálogo, departamentos, rangos,
// usuario admin + instructor, y el curso piloto "Growth Hacking Avanzado"
// completo (módulos, lecciones, quiz y examen) migrado desde los mocks
// de frontend/src/data para tener un caso end-to-end real desde el día uno.
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/auth/password.js';

const prisma = new PrismaClient();

// El seed crea usuarios con una contraseña conocida (esta en el repo). Solo
// corre contra una BD local salvo que se pida explicitamente.
const isLocalDatabase = /@(localhost|127.0.0.1)[:/]/.test(process.env.DATABASE_URL ?? '');
if (!isLocalDatabase && process.env.SEED_ALLOW_REMOTE !== '1') {
  console.error(
    'Seed bloqueado: DATABASE_URL no es local. Si de verdad quieres sembrar una BD remota ' +
      '(ej. staging), corre con SEED_ALLOW_REMOTE=1.',
  );
  process.exit(1);
}

// Contraseña de desarrollo para los usuarios sembrados. Cambiar antes de
// que personas reales usen estas cuentas.
const SEED_PASSWORD = 'RevoLab2026!';

const categories = [
  { slug: 'analytics-seo', label: 'Analytics & SEO' },
  { slug: 'branding', label: 'Branding y Estrategia de Marca' },
  { slug: 'creatividad', label: 'Creatividad' },
  { slug: 'comercial', label: 'Comercial' },
  { slug: 'contenido', label: 'Contenido' },
  { slug: 'data-science', label: 'Data Science' },
  { slug: 'diseno', label: 'Diseño' },
  { slug: 'experiencia-digital', label: 'Experiencia Digital' },
  { slug: 'growth-hacking', label: 'Growth Hacking' },
  { slug: 'inbound-marketing', label: 'Inbound Marketing' },
  { slug: 'performance', label: 'Performance' },
  { slug: 'planificacion-financiera', label: 'Planificación Financiera' },
  { slug: 'transformacion', label: 'Transformación' },
];

const departments = [
  { slug: 'experiencia-digital', label: 'Experiencia Digital' },
  { slug: 'marketing', label: 'Marketing' },
  { slug: 'tecnologia', label: 'Tecnología' },
  { slug: 'recursos-humanos', label: 'Recursos Humanos' },
];

const ranks = [
  { key: 'cadete', title: 'Cadete Espacial', category: 'EXPLORACIÓN', order: 0, minCompletedCourses: 0 },
  { key: 'tripulante', title: 'Tripulante en Formación', category: 'EXPLORACIÓN', order: 1, minCompletedCourses: 1 },
  { key: 'especialista', title: 'Especialista de Misión', category: 'EXPANSIÓN', order: 2, minCompletedCourses: 3 },
  { key: 'piloto', title: 'Piloto de Sistemas', category: 'EXPANSIÓN', order: 3, minCompletedCourses: 5 },
  { key: 'comandante', title: 'Comandante de Misión', category: 'EXPANSIÓN', order: 4, minCompletedCourses: 8 },
  { key: 'arquitecta', title: 'Arquitecta Orbital', category: 'TRASCENDENCIA', order: 5, minCompletedCourses: 12 },
  { key: 'exploradora', title: 'Exploradora de Horizontes', category: 'TRASCENDENCIA', order: 6, minCompletedCourses: 16 },
];

const growthHackingQuestions = [
  {
    text: '¿Cuál es la principal diferencia entre Marketing Tradicional y Growth Hacking?',
    options: [
      { label: 'El presupuesto publicitario', isCorrect: false },
      { label: 'El enfoque en todo el embudo (AARRR)', isCorrect: true },
      { label: 'El uso de redes sociales', isCorrect: false },
      { label: 'Ninguna de las anteriores', isCorrect: false },
    ],
  },
  {
    text: '¿Qué significa la métrica de Retención en el modelo AARRR?',
    options: [
      { label: 'Cuántos usuarios nuevos llegan al producto', isCorrect: false },
      { label: 'Cuántos usuarios vuelven y permanecen activos', isCorrect: true },
      { label: 'Cuánto dinero genera cada cliente', isCorrect: false },
      { label: 'Cuántas veces se comparte el producto', isCorrect: false },
    ],
  },
  {
    text: '¿Cuál es el objetivo principal de un experimento en Growth Hacking?',
    options: [
      { label: 'Validar hipótesis con datos medibles', isCorrect: true },
      { label: 'Aumentar el presupuesto de marketing', isCorrect: false },
      { label: 'Crear más contenido en redes sociales', isCorrect: false },
      { label: 'Reducir el equipo de ventas', isCorrect: false },
    ],
  },
];

function withOrder(question, questionIndex) {
  return {
    text: question.text,
    order: questionIndex,
    options: {
      create: question.options.map((option, optionIndex) => ({
        label: option.label,
        isCorrect: option.isCorrect,
        order: optionIndex,
      })),
    },
  };
}

async function main() {
  const categoryRecords = {};
  for (const category of categories) {
    categoryRecords[category.slug] = await prisma.category.upsert({
      where: { slug: category.slug },
      update: { label: category.label },
      create: category,
    });
  }

  const departmentRecords = {};
  for (const department of departments) {
    departmentRecords[department.slug] = await prisma.department.upsert({
      where: { slug: department.slug },
      update: { label: department.label },
      create: department,
    });
  }

  for (const rank of ranks) {
    await prisma.rank.upsert({
      where: { key: rank.key },
      update: rank,
      create: rank,
    });
  }
  const tripulanteRank = await prisma.rank.findUniqueOrThrow({ where: { key: 'tripulante' } });

  const seedPasswordHash = await hashPassword(SEED_PASSWORD);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@rompecabeza.cl' },
    update: {},
    create: {
      email: 'admin@rompecabeza.cl',
      passwordHash: seedPasswordHash,
      nombre: 'Administrador RevoLab',
      role: 'ADMIN',
      departmentId: departmentRecords['tecnologia'].id,
    },
  });

  const instructor = await prisma.user.upsert({
    where: { email: 'ariel.jeria@rompecabeza.cl' },
    update: {},
    create: {
      email: 'ariel.jeria@rompecabeza.cl',
      passwordHash: seedPasswordHash,
      nombre: 'Ariel Jeria',
      role: 'INSTRUCTOR',
      avatarUrl: '/images/home/instructor-ariel.webp',
      departmentId: departmentRecords['experiencia-digital'].id,
      rankId: tripulanteRank.id,
    },
  });

  const existingCourse = await prisma.course.findUnique({ where: { slug: 'growth-hacking' } });

  if (existingCourse) {
    console.log('Curso "growth-hacking" ya existe, se omite la creación del contenido.');
  } else {
    await prisma.course.create({
      data: {
        slug: 'growth-hacking',
        title: 'Growth Hacking Avanzado',
        description:
          'Aprende las estrategias que usan las startups para crecer exponencialmente.',
        about: [
          'Aprende las estrategias que usan las startups para crecer exponencialmente. En este curso profundizarás en metodologías probadas para adquirir y retener usuarios utilizando datos y experimentación continua.',
          'Ideal para perfiles de marketing, producto y fundadores que buscan escalar sus proyectos sin depender de grandes presupuestos publicitarios.',
        ],
        learningOutcomes: [
          'Crear embudos de conversión efectivos',
          'Optimizar la retención de usuarios (Cohort analysis)',
          'Diseñar y ejecutar experimentos A/B',
          'Automatizar procesos de marketing',
        ],
        tools: [
          { emoji: '🎨', name: 'Figma' },
          { emoji: '🤖', name: 'ChatGPT (IA)' },
          { emoji: '📊', name: 'Mixpanel' },
          { emoji: '📝', name: 'Notion' },
        ],
        coverImageUrl: '/images/home/course-growth-hacking.webp',
        level: 'Nivel Intermedio',
        durationLabel: '12h',
        videoHoursLabel: '3 horas de contenido en video',
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        publishedAt: new Date(),
        categoryId: categoryRecords['growth-hacking'].id,
        departmentId: departmentRecords['experiencia-digital'].id,
        instructorId: instructor.id,
        modules: {
          create: [
            {
              title: 'Módulo 1',
              slug: 'modulo-1',
              order: 0,
              lessons: {
                create: [
                  {
                    title: '¿Qué es el Growth Hacking?',
                    slug: 'leccion-1',
                    type: 'VIDEO',
                    order: 0,
                    durationSeconds: 630,
                    transcript: [
                      'Hola, bienvenidos a esta lección sobre Growth Hacking. El concepto de Growth Hacking no se trata solo de tácticas de marketing, sino de un enfoque sistemático para encontrar los canales más eficientes de crecimiento.',
                      'A diferencia del marketing tradicional, que a menudo se centra en el conocimiento de la marca (brand awareness), el Growth Hacking se centra en el crecimiento de todo el embudo, desde la adquisición hasta la retención y la recomendación.',
                    ],
                    quiz: {
                      create: {
                        kind: 'LESSON_QUIZ',
                        title: 'Quiz de Lección',
                        description:
                          'Responde estas preguntas sobre la lección para asegurar tu aprendizaje y continuar.',
                        passThreshold: 80,
                        questions: {
                          create: growthHackingQuestions.map(withOrder),
                        },
                      },
                    },
                  },
                  {
                    title: 'El mindset del Growth Hacker',
                    slug: 'leccion-2',
                    type: 'VIDEO',
                    order: 1,
                    durationSeconds: 630,
                    transcript: [
                      'Hola, bienvenidos a esta lección. En este módulo profundizarás en conceptos clave para aplicar lo aprendido de forma práctica en tu día a día profesional.',
                      'A diferencia de los enfoques tradicionales, aquí trabajaremos con metodologías basadas en datos, experimentación continua y mejora iterativa para lograr resultados medibles.',
                    ],
                  },
                  {
                    title: 'Métricas pirata (AARRR)',
                    slug: 'leccion-3',
                    type: 'VIDEO',
                    order: 2,
                    durationSeconds: 630,
                    transcript: [
                      'Hola, bienvenidos a esta lección. En este módulo profundizarás en conceptos clave para aplicar lo aprendido de forma práctica en tu día a día profesional.',
                      'A diferencia de los enfoques tradicionales, aquí trabajaremos con metodologías basadas en datos, experimentación continua y mejora iterativa para lograr resultados medibles.',
                    ],
                  },
                ],
              },
            },
          ],
        },
        finalExam: {
          create: {
            kind: 'FINAL_EXAM',
            title: 'Examen Final',
            description:
              'Pon a prueba todo lo aprendido. Necesitas un 80% para aprobar y obtener tu certificación.',
            passThreshold: 80,
            questions: {
              create: growthHackingQuestions.map(withOrder),
            },
          },
        },
      },
    });
  }

  console.log('Seed completado:', {
    admin: admin.email,
    instructor: instructor.email,
    categorias: categories.length,
    departamentos: departments.length,
    rangos: ranks.length,
    passwordDev: `${SEED_PASSWORD} (solo usuarios recién creados)`,
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
