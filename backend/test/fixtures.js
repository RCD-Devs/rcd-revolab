// Datos de prueba compartidos por los tests. Cada archivo crea los suyos con
// un prefijo unico y los borra al terminar (cleanup).
import prisma from '../src/config/db.js';

export function createFixtures(prefix) {
  const tag = `${prefix}-${Date.now()}`;
  const ids = { users: [], courses: [], paths: [] };

  async function makeUser(role, name) {
    const user = await prisma.user.create({
      data: { email: `${tag}-${name}@rompecabeza.cl`, nombre: name, role, passwordHash: 'x' },
    });
    ids.users.push(user.id);
    return user;
  }

  // Curso con N lecciones (tipo configurable), opcionalmente con examen
  // final de 1 pregunta, e inscribe a `enroll` (lista de usuarios).
  async function makeCourse({
    owner,
    status = 'PUBLISHED',
    lessons = 2,
    lessonType = 'TEXT',
    withExam = false,
    title,
    enroll = [],
  }) {
    const slug = `${tag}-${ids.courses.length}`;
    const course = await prisma.course.create({
      data: {
        slug,
        title: title ?? `Curso ${slug}`,
        description: 'test',
        status,
        instructorId: owner.id,
        modules: {
          create: {
            title: 'M1',
            slug: 'modulo-1',
            order: 0,
            lessons: {
              create: Array.from({ length: lessons }, (_, i) => ({
                title: `L${i + 1}`,
                slug: `leccion-${i + 1}`,
                type: lessonType,
                content: 'Texto',
                order: i,
              })),
            },
          },
        },
        ...(withExam && {
          finalExam: {
            create: {
              kind: 'FINAL_EXAM',
              title: 'Examen',
              questions: {
                create: {
                  text: '¿2+2?',
                  order: 0,
                  options: {
                    create: [
                      { label: '4', isCorrect: true, order: 0 },
                      { label: '5', isCorrect: false, order: 1 },
                    ],
                  },
                },
              },
            },
          },
        }),
        enrollments: { create: enroll.map((user) => ({ userId: user.id })) },
      },
      include: {
        modules: { include: { lessons: { orderBy: { order: 'asc' } } } },
        finalExam: { include: { questions: { include: { options: true } } } },
      },
    });
    ids.courses.push(course.id);
    return course;
  }

  async function cleanup() {
    const where = { courseId: { in: ids.courses } };
    await prisma.learningPath.deleteMany({ where: { OR: [{ id: { in: ids.paths } }, { createdById: { in: ids.users } }] } });
    await prisma.comment.deleteMany({ where: { OR: [where, { userId: { in: ids.users } }] } });
    await prisma.certificate.deleteMany({ where });
    await prisma.quizAttempt.deleteMany({ where: { userId: { in: ids.users } } });
    await prisma.enrollment.deleteMany({ where });
    await prisma.lessonProgress.deleteMany({ where: { userId: { in: ids.users } } });
    await prisma.course.deleteMany({ where: { id: { in: ids.courses } } });
    await prisma.user.deleteMany({ where: { id: { in: ids.users } } });
    await prisma.$disconnect();
  }

  return { tag, ids, makeUser, makeCourse, cleanup };
}

export const lessonIds = (course) => course.modules.flatMap((m) => m.lessons.map((l) => l.id));

export const correctAnswers = (course) =>
  Object.fromEntries(
    course.finalExam.questions.map((q) => [q.id, q.options.find((o) => o.isCorrect).id]),
  );
