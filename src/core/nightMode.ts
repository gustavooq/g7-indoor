import type { DeviceConfig } from '../types/models';

function parseMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function isWithinNightMode(
  nightMode: DeviceConfig['nightMode'],
  now: Date = new Date()
): boolean {
  if (!nightMode.enabled) return false;
  const current = now.getHours() * 60 + now.getMinutes();
  const start = parseMinutes(nightMode.startTime);
  const end = parseMinutes(nightMode.endTime);

  if (start === end) return false;
  if (start < end) {
    return current >= start && current < end;
  }
  return current >= start || current < end;
}
