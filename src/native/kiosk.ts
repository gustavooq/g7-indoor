import { Capacitor, registerPlugin } from '@capacitor/core';

interface IndoorKioskPluginInterface {
  getFreeStorageMB(): Promise<{ freeMB: number }>;
  setScreenBrightness(options: { value: number }): Promise<void>;
  canDrawOverlays(): Promise<{ granted: boolean }>;
  requestOverlayPermission(): Promise<void>;
}

const IndoorKiosk = registerPlugin<IndoorKioskPluginInterface>('IndoorKiosk');

export async function getFreeStorageMB(): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;
  try {
    const res = await IndoorKiosk.getFreeStorageMB();
    return res.freeMB ?? 0;
  } catch {
    return 0;
  }
}

export async function setScreenBrightness(value: number): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await IndoorKiosk.setScreenBrightness({ value });
  } catch {
    // ignore on web
  }
}

export async function canDrawOverlays(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true;
  try {
    const res = await IndoorKiosk.canDrawOverlays();
    return Boolean(res.granted);
  } catch {
    return false;
  }
}

export async function requestOverlayPermission(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await IndoorKiosk.requestOverlayPermission();
  } catch {
    // ignore
  }
}
