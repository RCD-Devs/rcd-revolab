import prisma from '../config/db.js';

export function findCertificate(userId, courseId) {
  return prisma.certificate.findUnique({
    where: { userId_courseId: { userId, courseId } },
  });
}

export function findCertificateByUserAndCourseSlug(userId, courseSlug) {
  return prisma.certificate.findFirst({
    where: { userId, course: { slug: courseSlug } },
    include: {
      user: { select: { nombre: true } },
      course: { select: { title: true, slug: true } },
    },
  });
}

export function findCertificateById(id) {
  return prisma.certificate.findUnique({
    where: { id },
    include: {
      user: { select: { nombre: true } },
      course: { select: { title: true, slug: true, instructor: { select: { nombre: true } } } },
    },
  });
}

export function createCertificate({ userId, courseId, linkedinMessage }) {
  return prisma.certificate.create({
    data: { userId, courseId, linkedinMessage },
  });
}
