import { execFileSync } from 'node:child_process';
import path from 'node:path';

type CleanupOptions = {
  applicationOpportunityIds?: string[];
  volunteerEmail?: string;
};

export function cleanupDemoArtifacts(options: CleanupOptions = {}): void {
  const env: NodeJS.ProcessEnv = { ...process.env };

  if (options.applicationOpportunityIds?.length) {
    env.VOLUNEX_E2E_CLEANUP_APPLICATION_OPPORTUNITY_IDS = options.applicationOpportunityIds.join(',');
  }
  if (options.volunteerEmail) {
    env.VOLUNEX_E2E_CLEANUP_VOLUNTEER_EMAIL = options.volunteerEmail;
  }

  execFileSync(process.execPath, [path.join('node_modules', 'tsx', 'dist', 'cli.mjs'), 'backend/prisma/cleanup-demo-artifacts.ts'], {
    cwd: process.cwd(),
    env,
    encoding: 'utf8',
    stdio: 'pipe',
  });
}
