import type { RssItem } from '../types/models';
import { httpGetText } from './http';

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractImageCascade(itemEl: Element, rawDescription: string): string | null {
  const mediaContent = itemEl.getElementsByTagName('media:content')[0];
  if (mediaContent?.getAttribute('url')) {
    return mediaContent.getAttribute('url');
  }

  const mediaThumb = itemEl.getElementsByTagName('media:thumbnail')[0];
  if (mediaThumb?.getAttribute('url')) {
    return mediaThumb.getAttribute('url');
  }

  const enclosure = itemEl.getElementsByTagName('enclosure')[0];
  const encType = enclosure?.getAttribute('type') || '';
  if (enclosure?.getAttribute('url') && (!encType || encType.startsWith('image/'))) {
    return enclosure.getAttribute('url');
  }

  const imgMatch = rawDescription.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch && imgMatch[1] && /^https?:\/\//i.test(imgMatch[1])) {
    return imgMatch[1];
  }

  return null;
}

export function parseRssXml(xml: string, fallbackSource: string, maxItems: number): RssItem[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'text/xml');
  const channelTitle =
    doc.querySelector('channel > title')?.textContent?.trim() || fallbackSource;
  const nodes = Array.from(doc.querySelectorAll('item')).slice(0, maxItems);

  return nodes.map((el, idx) => {
    const title = el.querySelector('title')?.textContent?.trim() || 'Notícia';
    const rawDesc = el.querySelector('description')?.textContent || '';
    const summary = stripHtml(rawDesc).slice(0, 260);
    const pubDate = el.querySelector('pubDate')?.textContent?.trim();
    const guid = el.querySelector('guid')?.textContent?.trim() || `${channelTitle}-${idx}`;
    const imageUrl = extractImageCascade(el, rawDesc);

    return {
      id: guid,
      title,
      summary,
      source: channelTitle,
      imageUrl,
      publishedAt: pubDate,
    };
  });
}

export async function fetchRssFeeds(urls: string[], maxItems: number): Promise<RssItem[]> {
  const cleanUrls = urls.map((u) => u.trim()).filter(Boolean);
  const all: RssItem[] = [];
  for (const url of cleanUrls) {
    try {
      const xml = await httpGetText(url);
      const host = new URL(url).hostname.replace(/^www\./, '');
      all.push(...parseRssXml(xml, host, maxItems));
    } catch {
      // Skip failing feed without crashing other feeds
    }
  }
  return all.slice(0, maxItems);
}
