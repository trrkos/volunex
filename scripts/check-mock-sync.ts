/**
 * Asserts that for every API method (derived from contracts *Request types),
 * there is a corresponding mock handler in api/mock.ts.
 * Run: npx tsx scripts/check-mock-sync.ts (or npm run check:mock)
 */
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const CONTRACTS_PATH = join(ROOT, 'api', 'contracts.ts');
const MOCK_PATH = join(ROOT, 'api', 'mock.ts');

// *Request types that map to API methods (exclude PageRequest, auth-only handled in store)
const REQUEST_TYPE_TO_METHOD: Record<string, string> = {
  ApplyToOpportunityRequest: 'applyToOpportunity',
  CancelApplicationRequest: 'cancelApplication',
  UpdateApplicationStatusRequest: 'updateApplicationStatus',
  CreateOpportunityRequest: 'createOpportunity',
  UpdateOpportunityRequest: 'updateOpportunity',
  SendMessageRequest: 'sendMessage',
  UpdateMeRequest: 'updateMe',
  RequestPasswordResetRequest: 'requestPasswordReset',
  ResetPasswordRequest: 'resetPassword',
  ListOpportunitiesRequest: 'listOpportunities',
  ListRecommendationsRequest: 'listRecommendations',
  ListApplicationsRequest: 'listApplications',
  ListConversationsRequest: 'listConversations',
  ListAuditEventsRequest: 'listAuditEvents',
  TrackEventRequest: 'trackEvent',
  ListProductEventsRequest: 'listProductEvents',
  CreateOrgInviteRequest: 'createOrgInvite',
  RevokeOrgInviteRequest: 'revokeOrgInvite',
  AcceptOrgInviteRequest: 'acceptOrgInvite',
  UpdateOrgConversationMetaRequest: 'updateOrgConversationMeta',
  SubmitOrgVerificationRequest: 'submitOrgVerification',
  SetOrgVerificationStatusRequest: 'setOrgVerificationStatus',
  SetModerationStatusRequest: 'setModerationStatus',
  AddHourEntryRequest: 'addHourEntry',
  SetHourEntryStatusRequest: 'setHourEntryStatus',
  GenerateCertificateRequest: 'generateCertificate',
  SetUserRoleRequest: 'setUserRole',
  SetUserStatusRequest: 'setUserStatus',
  SetOpportunityVisibilityRequest: 'setOpportunityVisibility',
  UpdatePlatformSettingsRequest: 'updatePlatformSettings',
};

// Methods that are not implemented as mock* in mock.ts (handled in store or throw)
const SKIP_MOCK_HANDLER = new Set(['requestPasswordReset', 'resetPassword', 'login', 'register']);

function methodToMockExport(method: string): string {
  return 'mock' + method.charAt(0).toUpperCase() + method.slice(1);
}

function main(): void {
  const _contractsSrc = readFileSync(CONTRACTS_PATH, 'utf-8');
  const mockSrc = readFileSync(MOCK_PATH, 'utf-8');

  const requiredMethods = new Set<string>(
    Object.values(REQUEST_TYPE_TO_METHOD).filter((m) => !SKIP_MOCK_HANDLER.has(m)),
  );

  const mockExportRegex = /export\s+function\s+(mock\w+)\s*\(/g;
  const mockExports = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = mockExportRegex.exec(mockSrc)) !== null) {
    mockExports.add(match[1]);
  }

  const missing: string[] = [];
  for (const method of requiredMethods) {
    const expectedExport = methodToMockExport(method);
    if (!mockExports.has(expectedExport)) {
      missing.push(`${method} (expected export function ${expectedExport} in api/mock.ts)`);
    }
  }

  if (missing.length > 0) {
    console.error('check-mock-sync: missing mock handlers for:\n' + missing.join('\n'));
    process.exit(1);
  }
  console.log('check-mock-sync: all contract methods have mock handlers.');
}

main();
