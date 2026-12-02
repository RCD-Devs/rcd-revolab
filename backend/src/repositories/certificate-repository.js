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

export function findCertificatesForAdmin({ search } = {}) {
  const term = search?.trim();
  return prisma.certificate.findMany({
    where: term
      ? {
          OR: [
            { user: { nombre: { contains: term, mode: 'insensitive' } } },
            { user: { email: { contains: term, mode: 'insensitive' } } },
            { course: { title: { contains: term, mode: 'insensitive' } } },
          ],
        }
      : {},
    orderBy: { issuedAt: 'desc' },
    take: 200,
    include: {
      user: { select: { nombre: true, email: true } },
      course: { select: { title: true } },
    },
  });
}

export function revokeCertificate(id, reason) {
  return prisma.certificate.update({
    where: { id },
    data: { revokedAt: new Date(), revokedReason: reason },
  });
}
