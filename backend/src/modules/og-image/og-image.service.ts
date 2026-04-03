import { Injectable } from '@nestjs/common';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import { PrismaService } from '../prisma/prisma.service';

type OgOpportunityData = {
  title: string;
  category: string;
  city: string;
  organizationName: string;
};

@Injectable()
export class OgImageService {
  constructor(private readonly prisma: PrismaService) {}

  async generateOpportunityImage(opportunityId: string): Promise<Buffer> {
    const row = await this.prisma.opportunity.findUnique({
      where: { id: opportunityId },
      select: {
        title: true,
        category: true,
        location: true,
        organizationName: true,
        organization: { select: { name: true } },
      },
    });

    if (!row) {
      return this.renderPng(this.buildHtml(null));
    }

    const data: OgOpportunityData = {
      title: row.title,
      category: row.category,
      city: row.location?.trim() ?? '',
      organizationName:
        row.organizationName?.trim() || row.organization?.name?.trim() || 'Dobro',
    };

    return this.renderPng(this.buildHtml(data));
  }

  private async renderPng(html: string): Promise<Buffer> {
    const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || (await chromium.executablePath());
    if (!executablePath) {
      throw new Error('Chromium executable path not found for OG image generation');
    }

    const browser = await puppeteer.launch({
      args: chromium.args,
      executablePath,
      headless: true,
    });

    try {
      const page = await browser.newPage();
      await page.setViewport({ width: 1200, height: 630 });
      await page.setContent(html, { waitUntil: 'load' });
      const screenshot = await page.screenshot({
        type: 'png',
        clip: { x: 0, y: 0, width: 1200, height: 630 },
      });
      return Buffer.isBuffer(screenshot) ? screenshot : Buffer.from(screenshot);
    } finally {
      await browser.close();
    }
  }

  private buildHtml(data: OgOpportunityData | null): string {
    const title = data?.title ?? 'Волонтёрская возможность';
    const category = data?.category ?? 'Dobro';
    const city = data?.city ?? '';
    const org = data?.organizationName ?? 'Dobro';

    const waveSvg = `
<svg class="wave" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true">
  <path fill="rgba(255,255,255,0.08)" d="M0,64 C200,20 400,100 600,48 C800,-4 1000,72 1200,40 L1200,120 L0,120 Z"/>
  <path fill="rgba(255,255,255,0.05)" d="M0,88 C180,120 420,40 600,72 C780,104 980,24 1200,56 L1200,120 L0,120 Z"/>
</svg>`;

    return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      width: 1200px;
      height: 630px;
      overflow: hidden;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
    }
    .root {
      position: relative;
      width: 1200px;
      height: 630px;
      background: linear-gradient(145deg, #16a34a 0%, #15803d 100%);
      color: #fff;
      display: flex;
      flex-direction: column;
      padding: 40px 48px 36px;
    }
    .logo {
      font-size: 36px;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-shadow: 0 2px 12px rgba(0,0,0,0.15);
    }
    .center {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px 8px 16px;
    }
    .title {
      margin: 0;
      text-align: center;
      font-size: 52px;
      font-weight: 800;
      line-height: 1.12;
      max-width: 1040px;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
      text-shadow: 0 2px 18px rgba(0,0,0,0.18);
    }
    .bottom {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 24px;
      z-index: 1;
    }
    .left-pills {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      max-width: 62%;
    }
    .badge {
      display: inline-block;
      padding: 10px 18px;
      border-radius: 999px;
      font-size: 20px;
      font-weight: 700;
      background: rgba(255,255,255,0.18);
      border: 1px solid rgba(255,255,255,0.35);
      backdrop-filter: blur(4px);
    }
    .city-pill {
      display: inline-block;
      padding: 10px 18px;
      border-radius: 999px;
      font-size: 19px;
      font-weight: 600;
      background: rgba(21,128,61,0.55);
      border: 1px solid rgba(255,255,255,0.25);
    }
    .org {
      font-size: 22px;
      font-weight: 700;
      text-align: right;
      max-width: 38%;
      line-height: 1.25;
      opacity: 0.98;
      word-break: break-word;
    }
    .wave {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      width: 100%;
      height: 120px;
      pointer-events: none;
    }
  </style>
</head>
<body>
  <div class="root">
    ${waveSvg}
    <div class="logo">Dobro</div>
    <div class="center">
      <h1 class="title">${this.escape(title)}</h1>
    </div>
    <div class="bottom">
      <div class="left-pills">
        <span class="badge">${this.escape(category)}</span>
        ${city ? `<span class="city-pill">${this.escape(city)}</span>` : ''}
      </div>
      <div class="org">${this.escape(org)}</div>
    </div>
  </div>
</body>
</html>`;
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
