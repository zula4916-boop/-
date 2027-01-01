// Safe read-only integration layer for the official Eitaa Mini App WebApp object
// Documented at https://github.com/eitaa/Documentation
// Never fabricates undocumented SDK methods or trusts initDataUnsafe as auth proof.

export interface EitaaWebAppHandle {
  initData?: string;
  initDataUnsafe?: {
    user?: {
      id?: number | string;
      first_name?: string;
      last_name?: string;
      username?: string;
    };
  };
  ready?: () => void;
  expand?: () => void;
}

declare global {
  interface Window {
    Eitaa?: {
      WebApp?: EitaaWebAppHandle;
    };
  }
}

export function getEitaaWebApp(): EitaaWebAppHandle | null {
  if (typeof window === 'undefined') return null;
  const webApp = window.Eitaa?.WebApp;
  if (!webApp) return null;
  return webApp;
}

export function initEitaaEnvironment(): {
  isInsideEitaa: boolean;
  initData: string;
  hintFirstName: string;
  hintLastName: string;
} {
  const webApp = getEitaaWebApp();
  if (!webApp) {
    return {
      isInsideEitaa: false,
      initData: '',
      hintFirstName: '',
      hintLastName: '',
    };
  }

  try {
    webApp.ready?.();
    webApp.expand?.();
  } catch {
    // Ignore optional viewport calls safely
  }

  const initData = typeof webApp.initData === 'string' ? webApp.initData : '';
  return {
    isInsideEitaa: Boolean(initData),
    initData,
    hintFirstName: webApp.initDataUnsafe?.user?.first_name ?? '',
    hintLastName: webApp.initDataUnsafe?.user?.last_name ?? '',
  };
}
