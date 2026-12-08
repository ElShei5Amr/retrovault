import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { GameOrientation } from './types';

let backHandler: (() => boolean) | null = null;

export async function initNativeShell(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#0a0b10' });
    await StatusBar.setOverlaysWebView({ overlay: true });
  } catch {
    // Ignore on platforms where StatusBar plugin is unavailable
  }

  try {
    await App.addListener('backButton', () => {
      if (backHandler && backHandler()) {
        return;
      }
      void App.minimizeApp();
    });
  } catch {
    // Ignore on web
  }
}

export function setBackButtonHandler(handler: (() => boolean) | null): void {
  backHandler = handler;
}

export async function setGameOrientation(orientation: GameOrientation): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    if (orientation === 'landscape') {
      await ScreenOrientation.lock({ orientation: 'landscape' });
    } else if (orientation === 'portrait') {
      await ScreenOrientation.lock({ orientation: 'portrait' });
    } else {
      await ScreenOrientation.unlock();
    }
  } catch {
    // Ignore if device restricts orientation lock
  }
}

export async function resetOrientation(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await ScreenOrientation.lock({ orientation: 'portrait' });
  } catch {
    // Ignore
  }
}
