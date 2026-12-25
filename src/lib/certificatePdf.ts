import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type { CertificateItem } from '../types';

const PERIOD_LABELS: Record<CertificateItem['periodType'], string> = {
  monthly: 'Monthly Innovation Cycle',
  semester: 'Semester Innovation Cycle',
  annual: 'Annual Innovation Cycle',
  overall: 'All-Time Excellence Ranking',
};

function drawAshokaChakraVector(doc: jsPDF, cx: number, cy: number, radius: number, color: [number, number, number]) {
  doc.setDrawColor(color[0], color[1], color[2]);
  doc.setFillColor(color[0], color[1], color[2]);
  doc.setLineWidth(0.35);
  doc.circle(cx, cy, radius, 'S');
  doc.setLineWidth(0.2);
  doc.circle(cx, cy, radius * 0.86, 'S');
  doc.circle(cx, cy, radius * 0.16, 'F');

  for (let i = 0; i < 24; i++) {
    const angle = (i * 15 * Math.PI) / 180;
    const x1 = cx + Math.cos(angle) * (radius * 0.16);
    const y1 = cy + Math.sin(angle) * (radius * 0.16);
    const x2 = cx + Math.cos(angle) * (radius * 0.86);
    const y2 = cy + Math.sin(angle) * (radius * 0.86);
    doc.setLineWidth(0.2);
    doc.line(x1, y1, x2, y2);

    const beadAngle = ((i * 15 + 7.5) * Math.PI) / 180;
    const bx = cx + Math.cos(beadAngle) * (radius * 0.86);
    const by = cy + Math.sin(beadAngle) * (radius * 0.86);
    doc.circle(bx, by, radius * 0.025, 'F');
  }
}

export function buildVerifyUrl(certId: string): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/verify/${encodeURIComponent(certId)}`;
  }
  return `/verify/${encodeURIComponent(certId)}`;
}

export async function generateCertificateQrDataUrl(certId: string): Promise<string> {
  const url = buildVerifyUrl(certId);
  return QRCode.toDataURL(url, {
    width: 240,
    margin: 1,
    color: { dark: '#080B16', light: '#FFFFFF' },
  });
}

export async function downloadCertificatePdf(cert: CertificateItem): Promise<void> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = 297;
  const H = 210;

  // Clean crisp white canvas
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, W, H, 'F');

  // Subtle top Indian tricolor ribbon bars
  doc.setFillColor(255, 153, 51); // Saffron #FF9933
  doc.rect(0, 0, W / 3, 5, 'F');
  doc.setFillColor(244, 246, 250); // Crisp White band
  doc.rect(W / 3, 0, W / 3, 5, 'F');
  doc.setFillColor(19, 136, 8); // India Green #138808
  doc.rect((W * 2) / 3, 0, W / 3, 5, 'F');

  // Bottom tricolor mirror ribbon
  doc.setFillColor(255, 153, 51);
  doc.rect(0, H - 5, W / 3, 5, 'F');
  doc.setFillColor(244, 246, 250);
  doc.rect(W / 3, H - 5, W / 3, 5, 'F');
  doc.setFillColor(19, 136, 8);
  doc.rect((W * 2) / 3, H - 5, W / 3, 5, 'F');

  // Outer navy frame & fine inner hairline border
  doc.setDrawColor(8, 11, 22);
  doc.setLineWidth(1.2);
  doc.rect(10, 11, W - 20, H - 22, 'S');
  doc.setDrawColor(0, 0, 128);
  doc.setLineWidth(0.3);
  doc.rect(13.5, 14.5, W - 27, H - 29, 'S');

  // Watermark Ashoka Chakra behind center text
  drawAshokaChakraVector(doc, W / 2, H / 2 + 2, 42, [229, 232, 242]);

  // Top Header Chakra Emblem
  drawAshokaChakraVector(doc, W / 2, 30, 8.5, [0, 0, 128]);

  // Brand name
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(8, 11, 22);
  doc.text('NAVARAS  ·  CAMPUS INNOVATORS', W / 2, 45, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('THINK INDIAN. INNOVATE TOGETHER. BUILD THE FUTURE.', W / 2, 50.5, { align: 'center' });

  // Certificate heading
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(28);
  doc.setTextColor(0, 0, 128);
  doc.text('CERTIFICATE OF ACHIEVEMENT', W / 2, 66, { align: 'center' });

  // Subtle decorative divider
  doc.setDrawColor(255, 153, 51);
  doc.setLineWidth(0.8);
  doc.line(95, 71, 132, 71);
  doc.setDrawColor(0, 0, 128);
  doc.line(134, 71, 163, 71);
  doc.setDrawColor(19, 136, 8);
  doc.line(165, 71, 202, 71);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(71, 85, 105);
  doc.text('This certificate is proudly presented to', W / 2, 82, { align: 'center' });

  // Student Name
  doc.setFont('times', 'bold');
  doc.setFontSize(34);
  doc.setTextColor(8, 11, 22);
  doc.text(cert.studentName || 'Student Innovator', W / 2, 98, { align: 'center' });

  // Name underline
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.4);
  doc.line(70, 102, W - 70, 102);

  // Branch & College metadata
  const subMeta = [
    cert.branch,
    cert.college,
    cert.memberId ? `Member ID: ${cert.memberId}` : '',
  ]
    .filter(Boolean)
    .join('   •   ');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(51, 65, 85);
  doc.text(subMeta, W / 2, 110, { align: 'center' });

  // Rank highlight box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(0, 0, 128);
  doc.setLineWidth(0.45);
  doc.roundedRect(68, 118, W - 136, 17, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(0, 0, 128);
  doc.text(cert.rankTitle, W / 2, 128.5, { align: 'center' });

  // Achievement description
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59);
  const periodLabel = cert.periodLabel || PERIOD_LABELS[cert.periodType] || 'Leaderboard Cycle';
  doc.text(
    `For securing Rank #${cert.rank} with ${cert.points.toLocaleString()} verified XP in the ${periodLabel}.`,
    W / 2,
    144,
    { align: 'center' }
  );

  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Awarded in recognition of consistent innovation, leadership, collaboration, and campus builder impact.',
    W / 2,
    150.5,
    { align: 'center' }
  );

  if (cert.status === 'revoked') {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(44);
    doc.setTextColor(225, 29, 72);
    doc.text('REVOKED', W / 2, 115, { align: 'center', angle: 18 });
  }

  // Bottom Left: Issue Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(8, 11, 22);
  doc.text('CERTIFICATE ID', 24, 166);
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(0, 0, 128);
  doc.text(cert.certId, 24, 171.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(8, 11, 22);
  doc.text('ISSUED ON', 24, 180);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(cert.issuedDateLabel || new Date().toLocaleDateString('en-IN'), 24, 185.5);

  // Bottom Center: Signature Line
  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.4);
  doc.line(W / 2 - 36, 177, W / 2 + 36, 177);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(8, 11, 22);
  doc.text(cert.issuedByName || 'NAVARAS Core Authority', W / 2, 182.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Authorized Signatory · NAVARAS Campus Innovators', W / 2, 187.5, { align: 'center' });

  // Bottom Right: QR Code Verification
  try {
    const qrDataUrl = await generateCertificateQrDataUrl(cert.certId);
    doc.addImage(qrDataUrl, 'PNG', W - 52, 158, 28, 28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(0, 0, 128);
    doc.text('SCAN TO VERIFY', W - 38, 189.5, { align: 'center' });
  } catch {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Verify online via ID', W - 38, 180, { align: 'center' });
  }

  const safeFile = cert.certId.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`NAVARAS_Certificate_${safeFile}.pdf`);
}
