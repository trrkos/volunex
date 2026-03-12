import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { FilesService } from './files.service';
import { PrismaService } from '../prisma/prisma.service';

const mockGetSignedUrl = jest.fn();
jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: (...args: unknown[]) => mockGetSignedUrl(...args),
}));

describe('FilesService', () => {
  let service: FilesService;

  describe('when S3 is not configured', () => {
    beforeEach(async () => {
      const findFirst = jest.fn().mockResolvedValue({
        maxUploadSizeBytes: 10 * 1024 * 1024,
        allowedMimeTypes: ['image/*', 'application/pdf'],
      });

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          FilesService,
          {
            provide: PrismaService,
          useValue: { platformSettings: { findFirst } },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'S3_BUCKET' || key === 'S3_REGION') return undefined;
              return process.env[key];
            }),
          },
        },
        ],
      }).compile();

      service = module.get(FilesService);
    });

    it('getPresignedUploadUrl returns s3Configured: false and uploadUrl about:blank', async () => {
      const result = await service.getPresignedUploadUrl(
        {
          entityType: 'message',
          entityId: 'e1',
          kind: 'file',
          name: 'file.pdf',
          mimeType: 'application/pdf',
          size: 1000,
        },
        'user-1',
      );

      expect(result.s3Configured).toBe(false);
      expect(result.uploadUrl).toBe('about:blank');
      expect(result.key).toBeDefined();
      expect(result.expiresIn).toBe(900);
    });
  });

  describe('when S3 is configured', () => {
    beforeEach(async () => {
      mockGetSignedUrl.mockResolvedValue('https://s3.example.com/presigned-url');
      const findFirst = jest.fn().mockResolvedValue({
        maxUploadSizeBytes: 10 * 1024 * 1024,
        allowedMimeTypes: ['image/*', 'application/pdf'],
      });

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          FilesService,
          {
            provide: PrismaService,
            useValue: { platformSettings: { findFirst } },
          },
          {
            provide: ConfigService,
            useValue: {
              get: jest.fn((key: string) => {
                switch (key) {
                  case 'S3_BUCKET': return 'test-bucket';
                  case 'S3_REGION': return 'eu-central-1';
                  case 'S3_ACCESS_KEY': return 'key';
                  case 'S3_SECRET_KEY': return 'secret';
                  default: return process.env[key];
                }
              }),
            },
          },
        ],
      }).compile();

      service = module.get(FilesService);
    });

    it('getPresignedUploadUrl returns s3Configured: true and real uploadUrl', async () => {
      const result = await service.getPresignedUploadUrl(
        {
          entityType: 'message',
          entityId: 'e1',
          kind: 'file',
          name: 'file.pdf',
          mimeType: 'application/pdf',
          size: 1000,
        },
        'user-1',
      );

      expect(result.s3Configured).toBe(true);
      expect(result.uploadUrl).toBe('https://s3.example.com/presigned-url');
      expect(result.uploadUrl).not.toBe('about:blank');
      expect(result.key).toBeDefined();
      expect(result.expiresIn).toBe(900);
    });
  });
});
