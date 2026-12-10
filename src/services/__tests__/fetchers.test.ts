import { describe, it, expect, vi } from 'vitest';
import { extractDriveId, filterDriveFiles } from '../drive';
import { parseRssXml } from '../rss';
import { mapOpenMeteoResponse } from '../weather';
import { mapAwesomeApiResponse } from '../quotes';

describe('external data fetchers', () => {
  it('extracts Google Drive folder and file IDs from common URL formats', () => {
    expect(extractDriveId('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp?usp=sharing')).toEqual({
      type: 'folder',
      id: '1AbCdEfGhIjKlMnOp',
    });
    expect(extractDriveId('https://drive.google.com/file/d/9XyZ_123-abc/view?usp=sharing')).toEqual({
      type: 'file',
      id: '9XyZ_123-abc',
    });
    expect(extractDriveId('https://drive.google.com/open?id=777888999')).toEqual({
      type: 'file',
      id: '777888999',
    });
  });

  it('rejects .mkv/.mov and files exceeding maxFileSizeMB with warnings', () => {
    const raw = [
      { id: '1', name: 'promo.mp4', mimeType: 'video/mp4', size: String(20 * 1024 * 1024), md5Checksum: 'aaa' },
      { id: '2', name: 'filme.mkv', mimeType: 'video/x-matroska', size: String(10 * 1024 * 1024) },
      { id: '3', name: 'pesado.mp4', mimeType: 'video/mp4', size: String(200 * 1024 * 1024) },
      { id: '4', name: 'banner.jpg', mimeType: 'image/jpeg', size: String(500 * 1024), md5Checksum: 'bbb' },
    ];
    const { items, warnings } = filterDriveFiles(raw, 'TEST_KEY', 150);
    expect(items.map((i) => i.id)).toEqual(['1', '4']);
    expect(items[0].downloadUrl).toContain('files/1?alt=media&key=TEST_KEY');
    expect(warnings.length).toBe(2);
  });

  it('extracts RSS images via cascade and falls back to null for Google News', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
      <channel>
        <title>G1</title>
        <item>
          <title>Notícia com media:content</title>
          <description>Resumo 1</description>
          <media:content url="https://img.example.com/1.jpg" medium="image" />
        </item>
        <item>
          <title>Notícia com img no HTML</title>
          <description><![CDATA[<img src="https://img.example.com/2.jpg" /> Texto da matéria]]></description>
        </item>
        <item>
          <title>Google News sem foto</title>
          <description>Apenas texto limpo</description>
        </item>
      </channel>
    </rss>`;
    const items = parseRssXml(xml, 'G1', 10);
    expect(items).toHaveLength(3);
    expect(items[0].imageUrl).toBe('https://img.example.com/1.jpg');
    expect(items[1].imageUrl).toBe('https://img.example.com/2.jpg');
    expect(items[1].summary).toContain('Texto da matéria');
    expect(items[2].imageUrl).toBeNull();
  });

  it('maps Open-Meteo and AwesomeAPI responses', () => {
    const w = mapOpenMeteoResponse('Curitiba', {
      current: { temperature_2m: 21.4, apparent_temperature: 22.1, relative_humidity_2m: 68, weather_code: 2 },
      daily: { temperature_2m_min: [15.2], temperature_2m_max: [25.8] },
    });
    expect(w.city).toBe('Curitiba');
    expect(w.temperatureC).toBe(21);
    expect(w.minC).toBe(15);
    expect(w.maxC).toBe(26);

    const q = mapAwesomeApiResponse({
      USDBRL: { code: 'USD', name: 'Dólar Americano/Real Brasileiro', bid: '5.85', pctChange: '0.42' },
    });
    expect(q).toHaveLength(1);
    expect(q[0].code).toBe('USD');
    expect(q[0].bid).toBe(5.85);
    expect(vi).toBeDefined();
  });
});
