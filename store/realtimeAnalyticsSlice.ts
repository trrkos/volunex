import type { StateCreator } from 'zustand';
import type { AppState } from './types';

export const createRealtimeAnalyticsSlice: StateCreator<AppState, [], [], Pick<AppState, 'realtimeMetricsHistory' | 'realtimeActivityFeed' | 'addRealtimeMetric' | 'addRealtimeActivity'>> = (set) => ({
  realtimeMetricsHistory: [],
  realtimeActivityFeed: [],
  addRealtimeMetric: (metric) => set((state) => {
    const history = [...state.realtimeMetricsHistory, metric];
    if (history.length > 60) history.shift();
    return { realtimeMetricsHistory: history };
  }),
  addRealtimeActivity: (activity) => set((state) => {
    const feed = [activity, ...state.realtimeActivityFeed];
    if (feed.length > 20) feed.pop();
    return { realtimeActivityFeed: feed };
  }),
});
