import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as certificateRepository from '../repositories/certificate-repository.js';
import { notify } from './notifications.js';

// Helvetica estandar de pdf-lib solo codifica WinAnsi: un emoji u otro
// caracter fuera de Latin-1 en el nombre o el titulo lanzaba excepcion, y
// como el PDF ahora se genera en cada descarga, eso seria un 500 permanente.
function pdfSafe(text) {
  return String(text ?? '').replace(/[^ -~ -ÿ]/g, '').trim();
}

async function renderCertificatePdf({ recipientName: rawName, courseTitle: rawTitle, instructorName: rawInstructor, issuedAt }) {
  const recipientName = pdfSafe(rawName);
  const courseTitle = pdfSafe(rawTitle);
  const instructorName = pdfSafe(rawInstructor);
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([842, 595]); // A4 landscape
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const font = await pdf.embedFont(StandardFonts.Helvetica);

  const { width, height } = page.getSize();
  const teal = rgb(0.02, 0.75, 0.66);
  const dark = rgb(0.09, 0.11, 0.16);

  page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(1, 1, 1) });
  page.drawRectangle({ x: 24, y: 24, width: width - 48, height: height - 48, borderColor: teal, borderWidth: 3 });

  page.drawText('REVOLAB', { x: width / 2 - 70, y: height - 100, size: 28, font: fontBold, color: teal });
  page.drawText('Certificado de Finalización', {
    x: width / 2 - 140,
    y: height - 140,
    size: 20,
    font: fontBold,
    color: dark,
  });

  page.drawText('Se certifica que', { x: width / 2 - 60, y: height - 220, size: 12, font, color: dark });
  page.drawText(recipientName, {
    x: width / 2 - (recipientName.length * 7),
    y: height - 260,
    size: 26,
    font: fontBold,
    color: dark,
  });
  page.drawText('completó satisfactoriamente el curso', {
    x: width / 2 - 130,
    y: height - 300,
    size: 12,
    font,
    color: dark,
  });
  page.drawText(courseTitle, {
    x: width / 2 - (courseTitle.length * 5.5),
    y: height - 335,
    size: 20,
    font: fontBold,
    color: teal,
  });

  page.drawText(`Fecha de emisión: ${issuedAt}`, { x: 80, y: 90, size: 10, font, color: dark });
  page.drawText(instructorName, { x: width - 260, y: 90, size: 10, font: fontBold, color: dark });
  page.drawText('Instructor', { x: width - 260, y: 75, size: 9, font, color: dark });

  return pdf.save();
}

function buildLinkedinMessage(courseTitle) {
  return `¡Feliz de anunciar que he completado "${courseTitle}" en REVO Lab! 🚀 Siempre buscando expandir mis conocimientos. #Marketing #REVO #Elearning`;
}

// Emite (o retorna si ya existe) el certificado de un usuario para un curso.
// Solo crea el registro: el PDF se genera al descargarlo (getCertificatePdf).
// Antes se subia al bucket publico con una key predecible
// (certificates/{slug}-{userId}.pdf), saltandose la URL firmada.
// Un certificado revocado no se vuelve a emitir solo: devuelve null.
export async function issueCertificate({ userId, course }) {
  const existing = await certificateRepository.findCertificate(userId, course.id);
  if (existing) return existing.revokedAt ? null : existing;

  const certificate = await certificateRepository.createCertificate({
    userId,
    courseId: course.id,
    linkedinMessage: buildLinkedinMessage(course.title),
  });
  await notify(userId, {
    title: 'Certificado emitido',
    description: `Completaste "${course.title}". Ya puedes descargar tu certificado.`,
    type: 'certificate',
    link: '/perfil?tab=certificados',
  });
  return certificate;
}

// PDF del certificado, solo para su dueño y si no esta revocado.
export async function getCertificatePdf(certificateId, userId) {
  const certificate = await certificateRepository.findCertificateById(certificateId);
  if (!certificate || certificate.userId !== userId || certificate.revokedAt) return null;

  const bytes = await renderCertificatePdf({
    recipientName: certificate.user.nombre,
    courseTitle: certificate.course.title,
    instructorName: certificate.course.instructor?.nombre ?? 'RevoLab',
    issuedAt: new Intl.DateTimeFormat('es-CL', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'America/Santiago',
    }).format(certificate.issuedAt),
  });

  return { bytes, fileName: `certificado-${certificate.course.slug}.pdf` };
}

function toPublicCertificate(certificate) {
  return {
    id: certificate.id,
    courseTitle: certificate.course.title,
    recipientName: certificate.user.nombre,
    linkedinMessage: certificate.linkedinMessage,
    issuedAt: certificate.issuedAt,
  };
}

export async function getCertificateForUser(certificateId, userId) {
  const certificate = await certificateRepository.findCertificateById(certificateId);
  if (!certificate || certificate.userId !== userId || certificate.revokedAt) return null;
  return toPublicCertificate(certificate);
}

export async function getCertificateForUserAndCourse(courseSlug, userId) {
  const certificate = await certificateRepository.findCertificateByUserAndCourseSlug(
    userId,
    courseSlug,
  );
  if (!certificate || certificate.revokedAt) return null;
  return toPublicCertificate(certificate);
}

const formatIssuedDate = (date) =>
  new Intl.DateTimeFormat('es-CL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Santiago',
  }).format(date);

// Verificacion publica (enlace para LinkedIn): solo nombre, curso, fecha y si
// sigue valido. Sin datos de contacto.
export async function getCertificateVerification(certificateId) {
  const certificate = await certificateRepository.findCertificateById(certificateId);
  if (!certificate) return null;
  return {
    id: certificate.id,
    recipientName: certificate.user.nombre,
    courseTitle: certificate.course.title,
    courseId: certificate.course.slug,
    issuedAt: formatIssuedDate(certificate.issuedAt),
    valid: !certificate.revokedAt,
    revokedAt: certificate.revokedAt ? formatIssuedDate(certificate.revokedAt) : null,
  };
}

export async function listCertificatesForAdmin({ search } = {}) {
  const certificates = await certificateRepository.findCertificatesForAdmin({ search });
  return certificates.map((certificate) => ({
    id: certificate.id,
    recipientName: certificate.user.nombre,
    recipientEmail: certificate.user.email,
    courseTitle: certificate.course.title,
    issuedAt: certificate.issuedAt,
    revokedAt: certificate.revokedAt,
    revokedReason: certificate.revokedReason,
  }));
}

// Admin: revoca (no borra) para que la verificacion publica diga "no valido".
export async function revokeCertificate(certificateId, reason) {
  const text = typeof reason === 'string' ? reason.trim() : '';
  if (!text || text.length > 500) return { error: 'Indica el motivo (hasta 500 caracteres).' };

  const certificate = await certificateRepository.findCertificateById(certificateId);
  if (!certificate) return null;
  if (certificate.revokedAt) return { error: 'El certificado ya está revocado.', status: 409 };

  const updated = await certificateRepository.revokeCertificate(certificateId, text);
  await notify(certificate.userId, {
    title: 'Certificado revocado',
    description: `Tu certificado de "${certificate.course.title}" fue revocado: ${text}`,
    type: 'certificate',
  });
  return { id: updated.id, revokedAt: updated.revokedAt };
}
