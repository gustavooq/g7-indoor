import { ref, onValue, set, update, onDisconnect, serverTimestamp } from 'firebase/database';
import { rtdb } from '../lib/firebase';
import type { DeviceStatus } from '../types/models';

export function startPresenceHeartbeat(
  deviceId: string,
  ownerUid: string,
  playerUid: string,
  getStats: () => {
    lastSync: number;
    freeStorageMB: number;
    cacheUsedMB: number;
    currentSlide: string;
    warnings: string[];
  }
): () => void {
  if (!rtdb) return () => {};

  const statusRef = ref(rtdb, `status/${deviceId}`);
  const connectedRef = ref(rtdb, '.info/connected');

  const writeStatus = () => {
    const stats = getStats();
    update(statusRef, {
      online: true,
      ownerUid,
      playerUid,
      lastSeen: serverTimestamp(),
      lastSync: stats.lastSync,
      freeStorageMB: stats.freeStorageMB,
      cacheUsedMB: stats.cacheUsedMB,
      currentSlide: stats.currentSlide,
      warnings: stats.warnings,
    }).catch(() => {});
  };

  const unsubConn = onValue(connectedRef, (snap) => {
    if (snap.val() === true) {
      onDisconnect(statusRef)
        .update({
          online: false,
          lastSeen: serverTimestamp(),
        })
        .catch(() => {});
      set(statusRef, {
        online: true,
        ownerUid,
        playerUid,
        lastSeen: serverTimestamp(),
        ...getStats(),
      }).catch(() => {});
    }
  });

  const interval = window.setInterval(writeStatus, 120_000);

  return () => {
    window.clearInterval(interval);
    unsubConn();
  };
}

export function subscribeDeviceStatus(
  deviceId: string,
  onUpdate: (status: DeviceStatus | null) => void
): () => void {
  if (!rtdb) return () => {};
  const statusRef = ref(rtdb, `status/${deviceId}`);
  return onValue(statusRef, (snap) => {
    onUpdate((snap.val() as DeviceStatus) || null);
  });
}
