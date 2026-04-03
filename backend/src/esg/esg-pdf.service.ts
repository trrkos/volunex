import { Injectable } from '@nestjs/common';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import type { EsgReportData } from './esg.service';

@Injectable()
export class EsgPdfService {
  async generatePDF(data: EsgReportData): Promise<Buffer> {
    const html = this.buildHtml(data);
    const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || (await chromium.executablePath());
    if (!executablePath) {
      throw new Error('Chromium executable path not found for PDF generation');
    }

    const browser = await puppeteer.launch({
      args: chromium.args,
      executablePath,
      headless: true,
      defaultViewport: { width: 1240, height: 1754 },
    });

    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'networkidle0' });
      const pdf = await page.pdf({ format: 'A4', printBackground: true });
      return Buffer.from(pdf);
    } finally {
      await browser.close();
    }
  }

  private buildHtml(data: EsgReportData): string {
    const summaryCards = [
      ['Total Volunteers', String(data.summary.totalVolunteers)],
      ['Total Hours', String(data.summary.totalHours)],
      ['Total Projects', String(data.summary.totalProjects)],
      ['Certificates', String(data.summary.totalCertificates)],
      ['Avg Hours / Volunteer', String(data.summary.avgHoursPerVolunteer)],
      ['Participation Rate', `${data.summary.volunteerParticipationRate}%`],
    ]
      .map(
        ([label, value]) => `
          <div class="metric-card">
            <div class="metric-label">${label}</div>
            <div class="metric-value">${value}</div>
          </div>`,
      )
      .join('');

    const categoryRows = data.categoriesBreakdown
      .map(
        (row) => `
          <div class="category-row">
            <div class="row-head">
              <span>${this.escape(row.category)}</span>
              <span>${row.hours}h (${row.percentOfTotal}%)</span>
            </div>
            <div class="bar-bg"><div class="bar-fill" style="width: ${Math.max(0, Math.min(100, row.percentOfTotal))}%;"></div></div>
            <div class="row-sub">${row.volunteers} volunteers</div>
          </div>`,
      )
      .join('');

    const dynamicsSvg = this.renderDynamicsSvg(data.monthlyDynamics);

    const sdgCards = data.sdgAlignment
      .map(
        (sdg) => `
          <div class="sdg-card">
            <div class="sdg-icon">${sdg.icon}</div>
            <div class="sdg-title">SDG ${sdg.number}</div>
            <div class="sdg-goal">${this.escape(sdg.goal)}</div>
            <div class="sdg-hours">${sdg.hours} h</div>
          </div>`,
      )
      .join('');

    const topVolunteers = data.topVolunteers
      .map(
        (v, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td>${this.escape(v.name)}</td>
          <td>${v.hours}</td>
          <td>${v.projects}</td>
          <td>${v.certificates}</td>
        </tr>`,
      )
      .join('');

    return `
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>ESG Report</title>
  <style>
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #0f172a; }
    .page {
      width: 210mm;
      min-height: 297mm;
      padding: 18mm;
      page-break-after: always;
      background: #ffffff;
      position: relative;
    }
    .page:last-child { page-break-after: auto; }
    .cover {
      color: #fff;
      background: linear-gradient(135deg, #16a34a, #15803d);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .dobro-logo { font-size: 44px; font-weight: 800; letter-spacing: 1px; }
    .cover-title { font-size: 42px; font-weight: 800; line-height: 1.1; margin-top: 28mm; }
    .cover-subtitle { font-size: 20px; opacity: 0.95; margin-top: 12px; }
    .cover-company { font-size: 30px; font-weight: 700; margin-top: 14mm; }
    .cover-period { font-size: 18px; margin-top: 6px; opacity: 0.95; }
    .section-title { font-size: 28px; font-weight: 800; margin: 0 0 16px; }
    .section-subtitle { color: #475569; margin: 0 0 18px; font-size: 14px; }
    .metrics-grid {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 12px;
    }
    .metric-card {
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 14px;
      min-height: 95px;
      background: #f8fafc;
    }
    .metric-label { color: #475569; font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; }
    .metric-value { margin-top: 12px; font-size: 28px; font-weight: 800; color: #166534; }
    .category-row { margin-bottom: 14px; }
    .row-head { display: flex; justify-content: space-between; font-weight: 700; font-size: 13px; margin-bottom: 5px; }
    .row-sub { color: #64748b; font-size: 12px; margin-top: 4px; }
    .bar-bg { background: #e2e8f0; height: 10px; border-radius: 999px; overflow: hidden; }
    .bar-fill { background: linear-gradient(90deg, #22c55e, #16a34a); height: 100%; }
    .sdg-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
    .sdg-card {
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 12px;
      background: #f8fafc;
      min-height: 120px;
    }
    .sdg-icon { font-size: 22px; }
    .sdg-title { font-weight: 700; margin-top: 8px; font-size: 14px; color: #166534; }
    .sdg-goal { margin-top: 4px; color: #334155; font-size: 12px; line-height: 1.35; }
    .sdg-hours { margin-top: 10px; font-size: 18px; font-weight: 800; }
    .table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 16px;
      font-size: 12px;
    }
    .table th, .table td {
      border: 1px solid #e2e8f0;
      padding: 8px;
      text-align: left;
    }
    .table th { background: #f1f5f9; }
    .method-list { margin: 0; padding-left: 18px; color: #334155; font-size: 14px; line-height: 1.7; }
    .cert-box {
      margin-top: 30px;
      border: 2px dashed #16a34a;
      border-radius: 14px;
      padding: 18px;
      text-align: center;
      color: #166534;
      font-size: 22px;
      font-weight: 800;
    }
    .impact-cards {
      margin-top: 18px;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
    }
    .impact-card {
      border: 1px solid #dcfce7;
      border-radius: 12px;
      background: #f0fdf4;
      padding: 12px;
    }
    .impact-label { color: #166534; font-size: 12px; font-weight: 700; }
    .impact-value { margin-top: 6px; font-size: 22px; font-weight: 800; color: #14532d; }
  </style>
</head>
<body>
  <section class="page cover">
    <div>
      <div class="dobro-logo">DOBRO</div>
      <div class="cover-title">ESG IMPACT REPORT</div>
      <div class="cover-subtitle">Volunteer Impact and Sustainability Contribution</div>
      <div class="cover-company">${this.escape(data.company.name)}</div>
      <div class="cover-period">${this.escape(data.period.label)}</div>
    </div>
    <div>Generated by Dobro Platform</div>
  </section>

  <section class="page">
    <h2 class="section-title">Executive Summary</h2>
    <p class="section-subtitle">Aggregated ESG indicators for the selected period.</p>
    <div class="metrics-grid">${summaryCards}</div>
    <div class="impact-cards">
      <div class="impact-card"><div class="impact-label">CO2 Prevented</div><div class="impact-value">${data.impactMetrics.co2Prevented}</div></div>
      <div class="impact-card"><div class="impact-label">Meals Equivalent</div><div class="impact-value">${data.impactMetrics.mealsEquivalent}</div></div>
      <div class="impact-card"><div class="impact-label">Trees Equivalent</div><div class="impact-value">${data.impactMetrics.treesEquivalent}</div></div>
    </div>
  </section>

  <section class="page">
    <h2 class="section-title">Categories Breakdown</h2>
    <p class="section-subtitle">Distribution of volunteer hours by project categories.</p>
    ${categoryRows || '<p>No category data for the selected period.</p>'}
  </section>

  <section class="page">
    <h2 class="section-title">Monthly Dynamics</h2>
    <p class="section-subtitle">Trend of hours and engagement by month.</p>
    ${dynamicsSvg}
    <table class="table">
      <thead>
        <tr>
          <th>Month</th>
          <th>Hours</th>
          <th>Volunteers</th>
          <th>New Projects</th>
        </tr>
      </thead>
      <tbody>
        ${data.monthlyDynamics
          .map(
            (m) => `
            <tr>
              <td>${m.month}</td>
              <td>${m.hours}</td>
              <td>${m.volunteers}</td>
              <td>${m.newProjects}</td>
            </tr>`,
          )
          .join('')}
      </tbody>
    </table>
  </section>

  <section class="page">
    <h2 class="section-title">SDG Alignment</h2>
    <p class="section-subtitle">Volunteer activities mapped to UN Sustainable Development Goals.</p>
    <div class="sdg-grid">${sdgCards || '<p>No SDG mapping available.</p>'}</div>
    <h3 style="margin-top:18px; margin-bottom:8px;">Top Volunteers</h3>
    <table class="table">
      <thead>
        <tr><th>#</th><th>Name</th><th>Hours</th><th>Projects</th><th>Certificates</th></tr>
      </thead>
      <tbody>
        ${topVolunteers || '<tr><td colspan="5">No data</td></tr>'}
      </tbody>
    </table>
  </section>

  <section class="page">
    <h2 class="section-title">Methodology</h2>
    <p class="section-subtitle">How metrics were calculated in Dobro Platform.</p>
    <ul class="method-list">
      <li>Only verified hour entries are included in ESG calculations.</li>
      <li>Volunteer participation uses active employees and volunteer activity in the selected period.</li>
      <li>SDG alignment is computed from project categories via deterministic rules.</li>
      <li>Impact equivalence uses fixed factors for CO2, meals, and trees.</li>
      <li>All calculations are generated automatically by the Dobro analytics engine.</li>
    </ul>
    <div class="cert-box">Certified by Dobro Platform</div>
  </section>
</body>
</html>`;
  }

  private renderDynamicsSvg(
    monthly: Array<{ month: string; hours: number; volunteers: number; newProjects: number }>,
  ): string {
    if (monthly.length === 0) return '<p>No monthly data.</p>';
    const width = 700;
    const height = 280;
    const paddingX = 48;
    const paddingY = 32;
    const chartWidth = width - paddingX * 2;
    const chartHeight = height - paddingY * 2;
    const maxHours = Math.max(...monthly.map((m) => m.hours), 1);
    const maxVolunteers = Math.max(...monthly.map((m) => m.volunteers), 1);
    const scaleY = (value: number, max: number) => paddingY + chartHeight - (value / max) * chartHeight;
    const stepX = monthly.length > 1 ? chartWidth / (monthly.length - 1) : 0;

    const hoursPath = monthly
      .map((m, idx) => `${paddingX + idx * stepX},${scaleY(m.hours, maxHours)}`)
      .join(' ');
    const volPath = monthly
      .map((m, idx) => `${paddingX + idx * stepX},${scaleY(m.volunteers, maxVolunteers)}`)
      .join(' ');

    const labels = monthly
      .map(
        (m, idx) =>
          `<text x="${paddingX + idx * stepX}" y="${height - 8}" font-size="11" text-anchor="middle" fill="#64748b">${m.month.slice(5)}</text>`,
      )
      .join('');

    return `
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="300" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff" />
        <line x1="${paddingX}" y1="${paddingY}" x2="${paddingX}" y2="${height - paddingY}" stroke="#cbd5e1" />
        <line x1="${paddingX}" y1="${height - paddingY}" x2="${width - paddingX}" y2="${height - paddingY}" stroke="#cbd5e1" />
        <polyline fill="none" stroke="#16a34a" stroke-width="3" points="${hoursPath}" />
        <polyline fill="none" stroke="#0f766e" stroke-width="3" points="${volPath}" />
        <text x="${paddingX}" y="${paddingY - 10}" font-size="12" fill="#166534">Hours</text>
        <text x="${paddingX + 70}" y="${paddingY - 10}" font-size="12" fill="#0f766e">Volunteers</text>
        ${labels}
      </svg>
    `;
  }

  private escape(value: string): string {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }
}
