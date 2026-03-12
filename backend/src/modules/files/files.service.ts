import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { S3Client } from '@aws-sdk/client-s3';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { PresignedUrlDto } from './dto/presigned-url.dto';
import type { ConfirmAttachmentDto } from './dto/confirm-attachment.dto';
import { AttachmentKind } from '@prisma/client';

const DEFAULT_MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const DEFAULT_ALLOWED_MIME = ['image/*', 'application/pdf'];
const PRESIGNED_EXPIRES_S = 900; // 15 min

function shortId(): string {
  return randomBytes(12).toString('base64url');
}

function extFromName(name: string): string {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i + 1).toLowerCase() || 'bin' : 'bin';
}

function mimeMatches(pattern: string, mimeType: string): boolean {
  if (pattern.endsWith('/*')) {
    const prefix = pattern.slice(0, -1);
    return mimeType === prefix || mimeType.startsWith(prefix);
  }
  return pattern === mimeType;
}

@Injectable()
export class FilesService {
  private s3Client: S3Client | null = null;
  private s3Bucket: string | null = null;
  private s3Region: string | null = null;
  private s3PublicBase: string | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    const get = (key: string) => this.config?.get<string>(key) ?? process.env[key];
    const bucket = get('S3_BUCKET');
    const region = get('S3_REGION');
    if (bucket && region) {
      this.s3Bucket = bucket;
      this.s3Region = region;
      const key = get('S3_ACCESS_KEY');
      const secret = get('S3_SECRET_KEY');
      this.s3Client = new S3Client({
        region,
        ...(key && secret && { credentials: { accessKeyId: key, secretAccessKey: secret } }),
      });
      this.s3PublicBase = get('S3_PUBLIC_BASE') ?? `https://${bucket}.s3.${region}.amazonaws.com`;
    }
  }

  private async getPlatformSettings() {
    const row = await this.prisma.platformSettings.findFirst();
    return {
      maxUploadSizeBytes: row?.maxUploadSizeBytes ?? DEFAULT_MAX_SIZE_BYTES,
      allowedMimeTypes: (row?.allowedMimeTypes?.length ? row.allowedMimeTypes : DEFAULT_ALLOWED_MIME) as string[],
    };
  }

  async getPresignedUploadUrl(dto: PresignedUrlDto, _userId: string) {
    const settings = await this.getPlatformSettings();
    if (dto.size > settings.maxUploadSizeBytes) {
      throw new BadRequestException({
        message: `File size exceeds limit of ${settings.maxUploadSizeBytes} bytes`,
        code: 'VALIDATION',
      });
    }
    const allowed = settings.allowedMimeTypes.some((p) => mimeMatches(p, dto.mimeType));
    if (!allowed) {
      throw new BadRequestException({
        message: `MIME type ${dto.mimeType} is not allowed`,
        code: 'VALIDATION',
      });
    }

    const ext = extFromName(dto.name);
    const key = `${dto.entityType}/${dto.entityId}/${shortId()}.${ext}`;

    if (this.s3Client && this.s3Bucket) {
      const command = new PutObjectCommand({
        Bucket: this.s3Bucket,
        Key: key,
        ContentType: dto.mimeType,
        ContentLength: dto.size,
      });
      const uploadUrl = await getSignedUrl(this.s3Client, command, { expiresIn: PRESIGNED_EXPIRES_S });
      return { uploadUrl, key, expiresIn: PRESIGNED_EXPIRES_S, s3Configured: true };
    }

    return {
      uploadUrl: 'about:blank',
      key,
      expiresIn: PRESIGNED_EXPIRES_S,
      s3Configured: false,
    };
  }

  private async assertCanAttachToEntity(entityType: string, entityId: string, userId: string) {
    switch (entityType) {
      case 'message': {
        const msg = await this.prisma.message.findUnique({
          where: { id: entityId },
          include: { conversation: true },
        });
        if (!msg || (msg.conversation.volunteerId !== userId && msg.conversation.organizerId !== userId)) {
          throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' });
        }
        return;
      }
      case 'application_form': {
        const app = await this.prisma.application.findUnique({ where: { id: entityId } });
        if (!app || app.volunteerId !== userId) {
          throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' });
        }
        return;
      }
      case 'org_verification': {
        const req = await this.prisma.orgVerificationRequest.findUnique({ where: { id: entityId } });
        if (!req || req.orgUserId !== userId) {
          throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' });
        }
        return;
      }
      case 'hour_entry': {
        const entry = await this.prisma.hourEntry.findUnique({ where: { id: entityId } });
        if (!entry || entry.volunteerId !== userId) {
          throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' });
        }
        return;
      }
      default:
        throw new BadRequestException({ message: 'Unknown entity type', code: 'VALIDATION' });
    }
  }

  async confirmAttachment(dto: ConfirmAttachmentDto, userId: string) {
    await this.assertCanAttachToEntity(dto.entityType, dto.entityId, userId);

    if (!this.s3Client || !this.s3Bucket) {
      throw new BadRequestException({
        message: 'S3 not configured; file upload is unavailable',
        code: 'VALIDATION',
      });
    }

    const url = this.s3PublicBase
      ? `${this.s3PublicBase}/${dto.key}`
      : `https://${this.s3Bucket}.s3.${this.s3Region}.amazonaws.com/${dto.key}`;

    const attachment = await this.prisma.attachment.create({
      data: {
        entityType: dto.entityType,
        entityId: dto.entityId,
        kind: dto.kind as AttachmentKind,
        name: dto.name,
        mimeType: dto.mimeType,
        size: dto.size,
        url,
        ...(dto.entityType === 'message' && { messageId: dto.entityId }),
      },
    });

    return {
      id: attachment.id,
      entityType: attachment.entityType,
      entityId: attachment.entityId,
      kind: attachment.kind,
      name: attachment.name,
      mimeType: attachment.mimeType,
      size: attachment.size,
      url: attachment.url,
      createdAt: attachment.createdAt?.toISOString(),
    };
  }
}
