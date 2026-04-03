import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { ConfigService } from '@nestjs/config';
import type { CertificateResponse } from './certificates.service';

@Injectable()
export class PdfService {
  constructor(private readonly config: ConfigService) {}

  async generateCertificatePdf(cert: CertificateResponse, volunteerName: string): Promise<Buffer> {
    const frontendUrl = this.config.get<string>('FRONTEND_URL', 'http://localhost:3000');
    const verifyUrl = `${frontendUrl}/#/certificates/verify/${cert.id}`;

    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      errorCorrectionLevel: 'M',
      margin: 1,
      scale: 6,
    });
    const qrBuffer = Buffer.from(qrDataUrl.split(',')[1], 'base64');

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 60 });
      const chunks: Buffer[] = [];
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Background
      doc.rect(0, 0, doc.page.width, doc.page.height).fill('#fafaf9');

      // Top accent bar
      doc.rect(0, 0, doc.page.width, 8).fill('#292524');

      // Border frame
      doc
        .rect(30, 20, doc.page.width - 60, doc.page.height - 40)
        .lineWidth(1)
        .stroke('#d6d3d1');

      // Title
      doc
        .fillColor('#292524')
        .font('Helvetica-Bold')
        .fontSize(28)
        .text('Добро', 60, 60, { align: 'center' });

      doc
        .font('Helvetica')
        .fontSize(12)
        .fillColor('#78716c')
        .text('Платформа волонтёрской деятельности', 60, 96, { align: 'center' });

      // Divider
      doc
        .moveTo(120, 128)
        .lineTo(doc.page.width - 120, 128)
        .lineWidth(0.5)
        .stroke('#d6d3d1');

      // Certificate header
      doc
        .fillColor('#292524')
        .font('Helvetica-Bold')
        .fontSize(18)
        .text('СЕРТИФИКАТ ВОЛОНТЁРА', 60, 150, { align: 'center' });

      // Content
      const issuedDate = new Date(cert.issuedAt).toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

      doc
        .font('Helvetica')
        .fontSize(13)
        .fillColor('#44403c')
        .text('Настоящим подтверждается, что', 60, 210, { align: 'center' });

      doc
        .font('Helvetica-Bold')
        .fontSize(22)
        .fillColor('#292524')
        .text(volunteerName, 60, 238, { align: 'center' });

      doc
        .font('Helvetica')
        .fontSize(13)
        .fillColor('#44403c')
        .text('являлся(ась) волонтёром в период', 60, 276, { align: 'center' });

      doc
        .font('Helvetica-Bold')
        .fontSize(16)
        .fillColor('#292524')
        .text(cert.periodLabel, 60, 300, { align: 'center' });

      doc
        .font('Helvetica')
        .fontSize(13)
        .fillColor('#44403c')
        .text('и подтвердил(а) волонтёрские часы:', 60, 332, { align: 'center' });

      doc
        .font('Helvetica-Bold')
        .fontSize(36)
        .fillColor('#292524')
        .text(`${cert.hoursTotal} ч`, 60, 356, { align: 'center' });

      // Footer info
      doc
        .font('Helvetica')
        .fontSize(10)
        .fillColor('#78716c')
        .text(`Дата выдачи: ${issuedDate}`, 60, 420, { align: 'center' })
        .text(`ID сертификата: ${cert.id}`, 60, 438, { align: 'center' });

      // QR code
      const qrSize = 110;
      const qrX = (doc.page.width - qrSize) / 2;
      doc.image(qrBuffer, qrX, 470, { width: qrSize, height: qrSize });

      doc
        .font('Helvetica')
        .fontSize(9)
        .fillColor('#a8a29e')
        .text('Отсканируйте QR-код для проверки подлинности', 60, 590, { align: 'center' });

      // Bottom bar
      doc.rect(0, doc.page.height - 8, doc.page.width, 8).fill('#292524');

      doc.end();
    });
  }
}
