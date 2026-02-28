export type FileValidationResult =
  | { ok: true }
  | { ok: false; reason: 'too_many' | 'too_large' | 'type_not_allowed' };

export type FileConstraints = {
  maxFiles: number;
  maxSizeBytes: number;
  allowedMimeTypes: string[];
};

export const DEFAULT_FILE_CONSTRAINTS: FileConstraints = {
  maxFiles: 5,
  maxSizeBytes: 10 * 1024 * 1024, // 10 MB
  allowedMimeTypes: [
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/plain',
    'application/zip',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // docx
  ],
};

export function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(value >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

export function validateFile(
  file: File,
  opts: {
    constraints: FileConstraints;
    existingCount: number;
    acceptedSoFar: number;
  }
): FileValidationResult {
  const { constraints, existingCount, acceptedSoFar } = opts;
  const nextCount = existingCount + acceptedSoFar + 1;
  if (nextCount > constraints.maxFiles) return { ok: false, reason: 'too_many' };

  if (file.size > constraints.maxSizeBytes) return { ok: false, reason: 'too_large' };

  const mime = file.type || 'application/octet-stream';
  if (!constraints.allowedMimeTypes.includes(mime) && !mime.startsWith('image/')) {
    return { ok: false, reason: 'type_not_allowed' };
  }

  return { ok: true };
}

export function validateFiles(
  files: File[],
  opts: { constraints?: FileConstraints; existingCount: number }
) {
  const constraints = opts.constraints ?? DEFAULT_FILE_CONSTRAINTS;
  const accepted: File[] = [];
  const rejected: Array<{ file: File; reason: 'too_many' | 'too_large' | 'type_not_allowed' }> = [];

  for (const f of files) {
    const res = validateFile(f, { constraints, existingCount: opts.existingCount, acceptedSoFar: accepted.length });
    if (res.ok) accepted.push(f);
    else rejected.push({ file: f, reason: 'reason' in res ? res.reason : 'type_not_allowed' });
  }

  return { accepted, rejected, constraints };
}

