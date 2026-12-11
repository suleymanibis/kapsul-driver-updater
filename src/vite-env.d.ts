/// <reference types="vite/client" />
import type { KapsulDriverApi } from '../electron/preload';

declare global {
  const __APP_VERSION__: string;
  interface Window {
    kapsulDriver?: KapsulDriverApi;
  }
}

export {};
