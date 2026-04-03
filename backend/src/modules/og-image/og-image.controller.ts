import { Controller, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { OgImageService } from './og-image.service';

@Controller('og-image')
export class OgImageController {
  constructor(private readonly ogImage: OgImageService) {}

  @Get('opportunity/:id')
  async opportunity(@Param('id') id: string, @Res() res: Response): Promise<void> {
    const buffer = await this.ogImage.generateOpportunityImage(id);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buffer);
  }
}
