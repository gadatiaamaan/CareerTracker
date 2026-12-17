import { useContext } from 'react';
import { AppInfoContext } from '@/context/appInfo';

/**
 * App-wide facts from the server. `aiEnabled` is true until the first load says otherwise, so AI controls
 * don't flash disabled; the server still answers 503 if the key is missing.
 */
export function useAppInfo() {
  const { info, refresh } = useContext(AppInfoContext);
  return {
    info,
    refresh,
    aiEnabled: info?.aiEnabled ?? true,
    publicDemo: info?.publicDemo ?? false,
  };
}

/** Why AI controls are disabled, for tooltips and inline notes. */
export function aiDisabledReason(publicDemo: boolean): string {
  return publicDemo
    ? 'AI features are turned off in this public demo. The sample jobs include example AI results.'
    : 'AI features need an OpenAI API key. Set OPENAI_API_KEY on the server (see Settings).';
}
