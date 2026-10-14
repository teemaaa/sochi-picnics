/// <reference types="vite/client" />

interface Window {
  Telegram?: {
    WebApp?: {
      ready: () => void;
      expand: () => void;
      setHeaderColor?: (color: string) => void;
      setBackgroundColor?: (color: string) => void;
      initData?: string;
      initDataUnsafe?: any;
      openTelegramLink?: (url: string) => void;
    };
  };
}
