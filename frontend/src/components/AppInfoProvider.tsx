import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { getAppInfo, type AppInfo } from '@/api/app';
import { AppInfoContext } from '@/context/appInfo';

/** Loads app information once after sign-in and shares it with every page. */
export function AppInfoProvider({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<AppInfo | null>(null);

  const refresh = useCallback(async () => {
    try {
      setInfo(await getAppInfo());
    } catch {
      // Pages report their own load errors; AI controls stay enabled and the server explains any failure.
    }
  }, []);

  useEffect(() => {
    let active = true;
    getAppInfo().then((loaded) => { if (active) setInfo(loaded); }).catch(() => {});
    return () => { active = false; };
  }, []);

  return <AppInfoContext.Provider value={{ info, refresh }}>{children}</AppInfoContext.Provider>;
}
