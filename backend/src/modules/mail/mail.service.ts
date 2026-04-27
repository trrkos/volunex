import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

type MailAttachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
};

/** Minimal opportunity + contact context for transactional templates. */
export type MailOpportunityContext = {
  id: string;
  title: string;
  date?: string | null;
  location?: string | null;
  description?: string;
  /** Thank-you email: verified hours for this opportunity */
  hoursLogged?: number;
  contactEmail?: string | null;
  contactPhone?: string | null;
  address?: string | null;
};

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    // SMTP_HOST is the minimum required variable; MAIL_FROM has a fallback value.
    return Boolean(this.config.get<string>('SMTP_HOST')?.trim());
  }

  isEmailNotificationsEnabled(): boolean {
    return this.config.get<string>('EMAIL_NOTIFICATIONS_ENABLED') === 'true' && this.isConfigured();
  }

  async sendEmail(to: string, subject: string, html: string): Promise<boolean> {
    return this.sendEmailWithAttachment(to, subject, html, []);
  }

  async sendEmailWithAttachment(
    to: string,
    subject: string,
    html: string,
    attachments: MailAttachment[],
  ): Promise<boolean> {
    if (this.config.get<string>('EMAIL_NOTIFICATIONS_ENABLED') !== 'true') {
      this.logger.log(`Email notifications disabled; email skipped to=${to} subject="${subject}"`);
      return false;
    }
    if (!this.isConfigured()) {
      this.logger.warn(
        `SMTP not configured (SMTP_HOST missing); email NOT sent → to=${to} subject="${subject}"`,
      );
      return false;
    }
    const from = this.config.get<string>('MAIL_FROM') ?? 'noreply@volunex.local';
    const transport = nodemailer.createTransport({
      host: this.config.get<string>('SMTP_HOST'),
      port: this.config.get<number>('SMTP_PORT') ?? 587,
      secure: this.config.get<string>('SMTP_SECURE') === 'true',
      auth:
        this.config.get<string>('SMTP_USER') && this.config.get<string>('SMTP_PASS')
          ? { user: this.config.get<string>('SMTP_USER'), pass: this.config.get<string>('SMTP_PASS') }
          : undefined,
    });
    const text = html.replace(/<[^>]+>/g, '');
    try {
      await transport.sendMail({
        from,
        to,
        subject,
        html,
        text,
        attachments: attachments.map((item) => ({
          filename: item.filename,
          content: item.content,
          contentType: item.contentType,
        })),
      });
      this.logger.log(`Email sent to ${to}: ${subject}`);
      return true;
    } catch (err) {
      this.logger.error(`Failed to send email to ${to}: ${err instanceof Error ? err.message : String(err)}`);
      return false;
    }
  }

  /**
   * Weekly digest: opportunity cards with inline CSS for email clients.
   * `opportunities` items: { id, title, category, location, description } (e.g. OpportunityResponse).
   */
  async sendDigestEmail(to: string, opportunities: any[], userName: string): Promise<boolean> {
    const base = (this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000').replace(/\/+$/, '');
    const subject = 'Your weekly volunteer opportunities - VOLUNEX';
    const escape = (s: string) =>
      String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const short = (text: string, max = 140) => {
      const t = text.replace(/\s+/g, ' ').trim();
      return t.length <= max ? t : `${t.slice(0, max - 1)}…`;
    };
    const cardsHtml = (opportunities ?? [])
      .slice(0, 5)
      .map((o) => {
        const id = String(o?.id ?? '');
        const title = escape(String(o?.title ?? 'Opportunity'));
        const category = escape(String(o?.category ?? ''));
        const city = escape(String(o?.location ?? ''));
        const desc = escape(short(String(o?.description ?? '')));
        const url = `${base}/opportunities/${encodeURIComponent(id)}`;
        return `
<tr><td style="padding:0 0 16px 0;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:12px;background:#ffffff;">
    <tr><td style="padding:20px 20px 12px 20px;">
      <div style="font-size:18px;font-weight:700;color:#111827;line-height:1.3;">${title}</div>
      <div style="margin-top:8px;">
        <span style="display:inline-block;background:#ecfdf5;color:#047857;font-size:12px;font-weight:600;padding:4px 10px;border-radius:999px;">${category}</span>
        ${city ? `<span style="display:inline-block;margin-left:8px;color:#6b7280;font-size:13px;">${city}</span>` : ''}
      </div>
      <p style="margin:12px 0 0 0;font-size:14px;line-height:1.5;color:#4b5563;">${desc}</p>
      <div style="margin-top:16px;">
        <a href="${url}" style="display:inline-block;background:#15803d;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:8px;">View opportunity</a>
      </div>
    </td></tr>
  </table>
</td></tr>`;
      })
      .join('');
    const greeting = escape(userName?.trim() || 'there');
    const html = `
<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#f3f4f6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
        <tr><td style="padding:0 0 8px 0;font-size:22px;font-weight:700;color:#111827;">Your weekly volunteer opportunities 🌱</td></tr>
        <tr><td style="padding:0 0 20px 0;font-size:15px;color:#4b5563;">Hi ${greeting}, here are picks tailored for you this week.</td></tr>
        <tr><td style="padding:0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:linear-gradient(135deg,#166534 0%,#15803d 100%);border-radius:12px 12px 0 0;">
            <tr><td style="padding:20px 24px;">
              <div style="font-size:20px;font-weight:800;color:#ffffff;letter-spacing:0.02em;">VOLUNEX</div>
              <div style="font-size:13px;color:#dcfce7;margin-top:4px;">Volunteer opportunities that matter</div>
            </td></tr>
          </table>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px;padding:20px 16px 8px 16px;">
            ${cardsHtml || '<tr><td style="padding:16px;color:#6b7280;">No opportunities to show this week.</td></tr>'}
          </table>
        </td></tr>
        <tr><td style="padding:24px 8px 8px 8px;font-size:12px;color:#9ca3af;text-align:center;line-height:1.6;">
          <a href="${base}/settings" style="color:#15803d;text-decoration:underline;">Unsubscribe</a> · Powered by VOLUNEX
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
    return this.sendEmailWithAttachment(to, subject, html, []);
  }

  private mailBaseUrl(): string {
    return (this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000').replace(/\/+$/, '');
  }

  private escapeMailText(s: string): string {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  private shortPlain(text: string, max = 200): string {
    const t = text.replace(/\s+/g, ' ').trim();
    return t.length <= max ? t : `${t.slice(0, max - 1)}…`;
  }

  private transactionalLayout(opts: {
    title: string;
    greetingName: string;
    intro: string;
    detailRows: { label: string; value: string }[];
    ctaLabel: string;
    ctaUrl: string;
    footerNote?: string;
  }): string {
    const base = this.mailBaseUrl();
    const esc = (s: string) => this.escapeMailText(s);
    const rows = opts.detailRows
      .filter((r) => r.value.trim().length > 0)
      .map(
        (r) =>
          `<tr><td style="padding:4px 0;font-size:13px;color:#6b7280;width:120px;vertical-align:top;">${esc(r.label)}</td><td style="padding:4px 0;font-size:14px;color:#111827;">${esc(r.value)}</td></tr>`,
      )
      .join('');
    const footer = opts.footerNote
      ? `<tr><td style="padding:16px 0 0 0;font-size:13px;color:#6b7280;line-height:1.5;">${esc(opts.footerNote)}</td></tr>`
      : '';
    return `
<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#f3f4f6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
        <tr><td style="padding:0 0 8px 0;font-size:20px;font-weight:700;color:#111827;">${esc(opts.title)}</td></tr>
        <tr><td style="padding:0 0 16px 0;font-size:15px;color:#4b5563;">Hi ${esc(opts.greetingName)},</td></tr>
        <tr><td style="padding:0 0 12px 0;font-size:15px;color:#374151;line-height:1.6;">${opts.intro}</td></tr>
        <tr><td style="padding:0 0 16px 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:16px 20px;">
            ${rows || '<tr><td style="font-size:14px;color:#6b7280;">—</td></tr>'}
          </table>
        </td></tr>
        <tr><td style="padding:0 0 8px 0;">
          <a href="${esc(opts.ctaUrl)}" style="display:inline-block;background:#15803d;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 22px;border-radius:8px;">${esc(opts.ctaLabel)}</a>
        </td></tr>
        ${footer}
        <tr><td style="padding:24px 8px 8px 8px;font-size:12px;color:#9ca3af;text-align:center;line-height:1.6;">
          Powered by VOLUNEX · <a href="${base}/settings" style="color:#15803d;text-decoration:underline;">Notification settings</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
  }

  /**
   * Reminder the day before an approved volunteer event.
   */
  async sendEventReminder(
    to: string,
    userName: string,
    opportunity: MailOpportunityContext,
  ): Promise<boolean> {
    const base = this.mailBaseUrl();
    const subject = `Tomorrow: ${opportunity.title} 🌱`;
    const oppUrl = `${base}/opportunities/${encodeURIComponent(opportunity.id)}`;
    const contact = [opportunity.contactEmail, opportunity.contactPhone].filter(Boolean).join(' · ');
    const addressLine = opportunity.address?.trim() || opportunity.location?.trim() || '';
    const intro = `Just a friendly reminder — your volunteer shift is <strong>tomorrow</strong>. Here are the details:`;
    const html = this.transactionalLayout({
      title: 'See you tomorrow!',
      greetingName: userName?.trim() || 'there',
      intro,
      detailRows: [
        { label: 'Event', value: opportunity.title },
        { label: 'When', value: opportunity.date ?? '—' },
        { label: 'Where / address', value: addressLine },
        { label: 'Contact', value: contact },
        { label: 'About', value: this.shortPlain(opportunity.description ?? '', 220) },
      ],
      ctaLabel: 'See you there!',
      ctaUrl: oppUrl,
      footerNote: 'Need to cancel? Open the opportunity and update your participation from the app.',
    });
    return this.sendEmailWithAttachment(to, subject, html, []);
  }

  async sendThankYouEmail(
    to: string,
    userName: string,
    opportunity: MailOpportunityContext,
  ): Promise<boolean> {
    const base = this.mailBaseUrl();
    const rawHours = opportunity.hoursLogged ?? 0;
    const hoursLabel =
      Math.abs(rawHours - Math.round(rawHours)) < 1e-6 ? String(Math.round(rawHours)) : rawHours.toFixed(1);
    const subject = 'Thank you for volunteering! ⭐';
    const reviewUrl = `${base}/opportunities/${encodeURIComponent(opportunity.id)}?review=1`;
    const intro = `Thank you for showing up for <strong>${this.escapeMailText(opportunity.title)}</strong>. Your time makes a difference — we recorded <strong>${hoursLabel}</strong> verified hour(s) for this activity.`;
    const html = this.transactionalLayout({
      title: 'Thank you!',
      greetingName: userName?.trim() || 'there',
      intro,
      detailRows: [
        { label: 'Opportunity', value: opportunity.title },
        { label: 'Hours logged', value: hoursLabel },
        { label: 'Date', value: opportunity.date ?? '—' },
      ],
      ctaLabel: 'Leave a review',
      ctaUrl: reviewUrl,
      footerNote: 'Your review helps other volunteers choose meaningful opportunities.',
    });
    return this.sendEmailWithAttachment(to, subject, html, []);
  }

  async sendReviewRequest(
    to: string,
    userName: string,
    opportunity: MailOpportunityContext,
  ): Promise<boolean> {
    const base = this.mailBaseUrl();
    const subject = `How was ${opportunity.title}? Share your experience`;
    const reviewUrl = `${base}/opportunities/${encodeURIComponent(opportunity.id)}?review=1`;
    const intro =
      'Your feedback helps other volunteers. <strong>Star rating and a short note</strong> make the platform better for everyone.';
    const html = this.transactionalLayout({
      title: 'How did it go?',
      greetingName: userName?.trim() || 'there',
      intro,
      detailRows: [{ label: 'Opportunity', value: opportunity.title }],
      ctaLabel: 'Rate & review (stars)',
      ctaUrl: reviewUrl,
      footerNote: 'Takes only 2 minutes.',
    });
    return this.sendEmailWithAttachment(to, subject, html, []);
  }

  async sendWaitlistPromotion(
    to: string,
    userName: string,
    opportunity: MailOpportunityContext,
  ): Promise<boolean> {
    const base = this.mailBaseUrl();
    const subject = `🎉 A spot opened up for ${opportunity.title}!`;
    const oppUrl = `${base}/opportunities/${encodeURIComponent(opportunity.id)}`;
    const intro = `Great news — <strong>a spot opened up</strong> for <strong>${this.escapeMailText(opportunity.title)}</strong>. <strong>You have 24 hours to confirm your spot</strong> before we offer it to the next person in line.`;
    const html = this.transactionalLayout({
      title: 'A spot is yours!',
      greetingName: userName?.trim() || 'there',
      intro,
      detailRows: [
        { label: 'Event', value: opportunity.title },
        { label: 'When', value: opportunity.date ?? '—' },
        { label: 'Where', value: opportunity.location?.trim() || opportunity.address?.trim() || '—' },
      ],
      ctaLabel: 'Confirm my spot',
      ctaUrl: oppUrl,
      footerNote: 'Confirm from the opportunity page so the organizer knows you are coming.',
    });
    return this.sendEmailWithAttachment(to, subject, html, []);
  }
}
