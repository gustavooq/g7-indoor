import { Capacitor, CapacitorHttp } from '@capacitor/core';

export async function httpGetText(url: string): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.get({ url, responseType: 'text' });
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`HTTP ${res.status} ao acessar ${url}`);
    }
    return typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} ao acessar ${url}`);
  return res.text();
}

export async function httpGetJson<T>(url: string): Promise<T> {
  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.get({ url, responseType: 'json' });
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`HTTP ${res.status} ao acessar ${url}`);
    }
    return (typeof res.data === 'string' ? JSON.parse(res.data) : res.data) as T;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} ao acessar ${url}`);
  return (await res.json()) as T;
}
