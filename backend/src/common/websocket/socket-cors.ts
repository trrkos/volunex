const DEFAULT_DEV_ORIGINS = ['http://localhost:3000', 'http://127.0.0.1:3000'];

function readAllowedOrigins(): string[] {
  const configured = [process.env.CORS_ORIGIN, process.env.FRONTEND_URL]
    .flatMap((value) => (value ?? '').split(','))
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin && origin !== '*');

  const origins = configured.length > 0 ? configured : DEFAULT_DEV_ORIGINS;
  return [...new Set(origins)];
}

export function getSocketCorsOptions() {
  return {
    origin: readAllowedOrigins(),
    credentials: true,
    methods: ['GET', 'POST'],
  };
}
