import { create } from 'zustand';
import type { AppState } from './types';
import { createAuthSlice } from './authSlice';
import { createOpportunitiesSlice } from './opportunitiesSlice';
import { createApplicationsSlice } from './applicationsSlice';
import { createConversationsSlice } from './conversationsSlice';
import { createChatSlice } from './chatSlice';
import { createOrgWorkspaceSlice } from './orgWorkspaceSlice';
import { createReviewsSlice } from './reviewsSlice';
import { createRecommendationsSlice } from './recommendationsSlice';
import { createModerationSlice } from './moderationSlice';
import { createAdminSlice } from './adminSlice';
import { createHoursSlice } from './hoursSlice';
import { createNotificationsSlice } from './notificationsSlice';
import { createAnalyticsSlice } from './analyticsSlice';
import { createRealtimeAnalyticsSlice } from './realtimeAnalyticsSlice';
import { createOfflineSlice } from './offlineSlice';

export const useAppStore = create<AppState>()((...a) => ({
  ...createAuthSlice(...a),
  ...createOfflineSlice(...a),
  ...createOpportunitiesSlice(...a),
  ...createApplicationsSlice(...a),
  ...createConversationsSlice(...a),
  ...createChatSlice(...a),
  ...createOrgWorkspaceSlice(...a),
  ...createReviewsSlice(...a),
  ...createRecommendationsSlice(...a),
  ...createModerationSlice(...a),
  ...createAdminSlice(...a),
  ...createHoursSlice(...a),
  ...createNotificationsSlice(...a),
  ...createAnalyticsSlice(...a),
  ...createRealtimeAnalyticsSlice(...a),
}));

export type { AppState } from './types';
