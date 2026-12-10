import type { QuoteItem } from '../types/models';
import { httpGetJson } from './http';

export type AwesomeApiRaw = Record<
  string,
  { code: string; name: string; bid: string; pctChange: string }
>;

export function mapAwesomeApiResponse(raw: AwesomeApiRaw): QuoteItem[] {
  const now = Date.now();
  return Object.values(raw).map((entry) => ({
    code: entry.code,
    name: entry.name.split('/')[0],
    bid: Number(entry.bid),
    pctChange: Number(entry.pctChange),
    fetchedAt: now,
  }));
}

export async function fetchQuotes(currencies: string[]): Promise<QuoteItem[]> {
  if (currencies.length === 0) return [];
  const url = `https://economia.awesomeapi.com.br/json/last/${currencies.join(',')}`;
  const raw = await httpGetJson<AwesomeApiRaw>(url);
  return mapAwesomeApiResponse(raw);
}
