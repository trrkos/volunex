/**
 * Validates required env vars at startup. Throws if any mandatory var is missing.
 */
export function validateEnv(env: NodeJS.ProcessEnv): Record<string, string | number> {
  const required: Record<string, { env: string; type: 'string' | 'number' }> = {
    PORT: { env: 'PORT', type: 'number' },
    NODE_ENV: { env: 'NODE_ENV', type: 'string' },
    DATABASE_URL: { env: 'DATABASE_URL', type: 'string' },
    JWT_ACCESS_SECRET: { env: 'JWT_ACCESS_SECRET', type: 'string' },
    JWT_REFRESH_SECRET: { env: 'JWT_REFRESH_SECRET', type: 'string' },
    JWT_ACCESS_TTL: { env: 'JWT_ACCESS_TTL', type: 'string' },
    JWT_REFRESH_TTL: { env: 'JWT_REFRESH_TTL', type: 'string' },
  };

  const out: Record<string, string | number> = {};
  for (const [key, { env: envKey, type }] of Object.entries(required)) {
    const raw = env[envKey];
    if (raw === undefined || raw === '') {
      throw new Error(`Missing required env: ${envKey}`);
    }
    if (type === 'number') {
      const n = Number(raw);
      if (Number.isNaN(n)) throw new Error(`Invalid number for env: ${envKey}`);
      out[key] = n;
    } else {
      out[key] = raw;
    }
  }

  out.PORT = typeof out.PORT === 'number' ? out.PORT : Number(env.PORT ?? 3001) || 3001;
  out.CORS_ORIGIN = (env.CORS_ORIGIN as string) || '*';
  out.FEATURE_ESG =
    env.FEATURE_ESG === 'true' || env.FEATURE_ESG === 'false' ? env.FEATURE_ESG : 'false';
  return out;
}

export type EnvConfig = ReturnType<typeof validateEnv>;

/** Typed helper for feature flags from validated config (e.g. FEATURE_ESG). */
export const isFeatureEnabled = (flag: string | undefined): boolean => flag === 'true';
