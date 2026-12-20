import { useContext } from 'react';
import { BROWSER_DEMO } from '@/api/client';
import type { AiFeature } from '@/api/app';
import { AppInfoContext } from '@/context/appInfo';

/**
 * App-wide facts from the server. `aiEnabled` is true until the first load says otherwise, so AI controls
 * don't flash disabled; the server still answers 503 if the key is missing. Pass a feature to ask about just that one.
 */
export function useAppInfo(feature?: AiFeature) {
  const { info, refresh } = useContext(AppInfoContext);
  return {
    info,
    refresh,
    aiEnabled: (info?.aiEnabled ?? true) && (!feature || !info?.aiFeatures || info.aiFeatures.includes(feature)),
    publicDemo: info?.publicDemo ?? false,
  };
}

/** Why AI controls are disabled, for tooltips and inline notes. */
export function aiDisabledReason(publicDemo: boolean): string {
  if (BROWSER_DEMO) return 'This AI feature is part of the full app. The sample jobs include example AI results.';
  return publicDemo
    ? 'AI features are turned off in this public demo. The sample jobs include example AI results.'
    : 'AI features need an OpenAI API key. Set OPENAI_API_KEY on the server (see Settings).';
}

/** Shown where demo visitors paste text for the AI. */
export const DEMO_AI_NOTICE = 'This demo uses Google’s free AI tier, which may use what you paste to improve its products. Please leave out personal details.';
