import { signInAnonymously } from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from 'firebase/firestore';
import { Preferences } from '@capacitor/preferences';
import { auth, db } from '../lib/firebase';
import { createDefaultDeviceConfig, type DeviceDoc } from '../types/models';

const PAIRING_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const DEVICE_ID_KEY = 'midia_device_id';

export function generatePairingCode(): string {
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += PAIRING_ALPHABET[Math.floor(Math.random() * PAIRING_ALPHABET.length)];
  }
  return out;
}

export async function getOrCreateDeviceId(): Promise<string> {
  const { value } = await Preferences.get({ key: DEVICE_ID_KEY });
  if (value) return value;
  const generated =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `tv-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await Preferences.set({ key: DEVICE_ID_KEY, value: generated });
  return generated;
}

export async function ensurePlayerAuth(): Promise<{ deviceId: string; playerUid: string }> {
  const deviceId = await getOrCreateDeviceId();
  if (!auth) {
    return { deviceId, playerUid: 'offline-local' };
  }
  if (auth.currentUser) {
    return { deviceId, playerUid: auth.currentUser.uid };
  }
  const cred = await signInAnonymously(auth);
  return { deviceId, playerUid: cred.user.uid };
}

export async function createPairingRequest(
  _oldDeviceId: string,
  playerUid: string
): Promise<string> {
  const freshDeviceId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `tv-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await Preferences.set({ key: DEVICE_ID_KEY, value: freshDeviceId });
  const code = generatePairingCode();
  if (!db) return code;
  const now = Date.now();
  await setDoc(doc(db, 'pairingCodes', code), {
    deviceId: freshDeviceId,
    playerUid,
    createdAt: now,
    expiresAt: now + 30 * 60 * 1000,
    pairedBy: null,
  });
  return code;
}

export function subscribePairingStatus(
  code: string,
  onPaired: (deviceId: string) => void
): () => void {
  if (!db) return () => {};
  return onSnapshot(doc(db, 'pairingCodes', code), (snap) => {
    const data = snap.data();
    if (data?.pairedBy && data?.deviceId) {
      onPaired(data.deviceId as string);
    }
  });
}

export async function claimPairingCode(
  rawCode: string,
  ownerUid: string,
  deviceName: string,
  driveApiKey?: string
): Promise<string> {
  if (!db) throw new Error('Firebase não configurado.');
  const code = rawCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const codeRef = doc(db, 'pairingCodes', code);
  const snap = await getDoc(codeRef);
  if (!snap.exists()) {
    throw new Error('Código de pareamento não encontrado ou expirado.');
  }
  const data = snap.data();
  const deviceId = data.deviceId as string;
  const playerUid = data.playerUid as string;
  const now = Date.now();

  const deviceDoc: DeviceDoc = {
    id: deviceId,
    ownerUid,
    playerUid,
    name: deviceName.trim() || 'Nova TV',
    driveApiKey: driveApiKey || '',
    config: createDefaultDeviceConfig(),
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(db, 'devices', deviceId), deviceDoc);
  await updateDoc(codeRef, { pairedBy: ownerUid });
  setTimeout(() => {
    deleteDoc(codeRef).catch(() => {});
  }, 5000);

  return deviceId;
}
