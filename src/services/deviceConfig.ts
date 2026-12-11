import { doc, onSnapshot, updateDoc, deleteDoc, collection, query, where } from 'firebase/firestore';
import { Preferences } from '@capacitor/preferences';
import { db } from '../lib/firebase';
import type { DeviceConfig, DeviceDoc, RemoteCommand } from '../types/models';

const LOCAL_DEVICE_KEY = 'midia_cached_device_doc_v1';

export function cloneDeviceConfig(source: DeviceConfig): DeviceConfig {
  return JSON.parse(JSON.stringify(source)) as DeviceConfig;
}

export async function loadCachedDeviceDoc(): Promise<DeviceDoc | null> {
  const { value } = await Preferences.get({ key: LOCAL_DEVICE_KEY });
  if (!value) return null;
  try {
    return JSON.parse(value) as DeviceDoc;
  } catch {
    return null;
  }
}

export async function saveCachedDeviceDoc(docData: DeviceDoc): Promise<void> {
  await Preferences.set({ key: LOCAL_DEVICE_KEY, value: JSON.stringify(docData) });
}

export async function clearCachedDeviceDoc(): Promise<void> {
  await Preferences.remove({ key: LOCAL_DEVICE_KEY });
}

export function subscribeDeviceConfig(
  deviceId: string,
  onUpdate: (docData: DeviceDoc | null) => void
): () => void {
  if (!db) return () => {};
  return onSnapshot(doc(db, 'devices', deviceId), (snap) => {
    if (!snap.exists()) {
      onUpdate(null);
      return;
    }
    const data = snap.data() as DeviceDoc;
    saveCachedDeviceDoc(data).catch(() => {});
    onUpdate(data);
  });
}

export function subscribeOwnerDevices(
  ownerUid: string,
  onUpdate: (devices: DeviceDoc[]) => void
): () => void {
  if (!db) return () => {};
  const q = query(collection(db, 'devices'), where('ownerUid', '==', ownerUid));
  return onSnapshot(q, (snap) => {
    const list = snap.docs.map((d) => d.data() as DeviceDoc);
    list.sort((a, b) => a.name.localeCompare(b.name));
    onUpdate(list);
  });
}

export async function saveDeviceConfig(
  deviceId: string,
  name: string,
  config: DeviceConfig
): Promise<void> {
  if (!db) throw new Error('Firebase não configurado.');
  await updateDoc(doc(db, 'devices', deviceId), {
    name: name.trim() || 'TV',
    config,
    updatedAt: Date.now(),
  });
}

export async function deleteDevice(deviceId: string): Promise<void> {
  if (!db) throw new Error('Firebase não configurado.');
  await deleteDoc(doc(db, 'devices', deviceId));
}

export async function sendRemoteCommand(
  deviceId: string,
  type: RemoteCommand['type']
): Promise<void> {
  if (!db) throw new Error('Firebase não configurado.');
  await updateDoc(doc(db, 'devices', deviceId), {
    pendingCommand: { type, issuedAt: Date.now() },
    updatedAt: Date.now(),
  });
}
