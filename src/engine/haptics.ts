import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { storage } from './storage';

export const haptics = {
  light(): void {
    if (!storage.getSettings().hapticsEnabled) return;
    if (Capacitor.isNativePlatform()) {
      void Haptics.impact({ style: ImpactStyle.Light });
    } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(10);
    }
  },

  medium(): void {
    if (!storage.getSettings().hapticsEnabled) return;
    if (Capacitor.isNativePlatform()) {
      void Haptics.impact({ style: ImpactStyle.Medium });
    } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(22);
    }
  },

  heavy(): void {
    if (!storage.getSettings().hapticsEnabled) return;
    if (Capacitor.isNativePlatform()) {
      void Haptics.impact({ style: ImpactStyle.Heavy });
    } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(40);
    }
  },

  success(): void {
    if (!storage.getSettings().hapticsEnabled) return;
    if (Capacitor.isNativePlatform()) {
      void Haptics.notification({ type: NotificationType.Success });
    } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([15, 40, 20]);
    }
  },

  error(): void {
    if (!storage.getSettings().hapticsEnabled) return;
    if (Capacitor.isNativePlatform()) {
      void Haptics.notification({ type: NotificationType.Error });
    } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([45, 30, 60]);
    }
  },
};
