import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const DEFAULT_CATEGORIES = [
  'ecology',
  'education',
  'culture',
  'health',
  'social',
  'sport',
  'animals',
  'elderly',
  'children',
];

const DEFAULT_MODERATION_SETTINGS = {
  slaHours: 24,
  reportReasons: ['spam', 'offensive', 'misleading', 'other'],
  resolveReasons: ['no_violation', 'content_removed', 'user_warned', 'other'],
  rejectReasons: ['invalid_report', 'duplicate', 'other'],
  noteTemplates: ['default_resolve', 'default_reject', 'warning'],
};

@Injectable()
export class BootstrapService implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    if (!this.prisma) return;
    const count = await this.prisma.platformSettings.count();
    if (count === 0) {
      await this.prisma.platformSettings.create({
        data: {
          categories: DEFAULT_CATEGORIES,
          maxFilesPerUpload: 5,
          maxUploadSizeBytes: 10 * 1024 * 1024,
          allowedMimeTypes: ['image/*', 'application/pdf'],
          moderationSettings: DEFAULT_MODERATION_SETTINGS as object,
        },
      });
    }
  }
}
