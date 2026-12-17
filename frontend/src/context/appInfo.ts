import { createContext } from 'react';
import type { AppInfo } from '@/api/app';

export interface AppInfoState {
  /** Null until the first load finishes. */
  info: AppInfo | null;
  /** Reloads after data changes (sample data loaded or removed, everything deleted). */
  refresh: () => Promise<void>;
}

export const AppInfoContext = createContext<AppInfoState>({ info: null, refresh: async () => {} });
