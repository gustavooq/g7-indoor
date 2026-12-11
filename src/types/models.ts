export interface NoticeItem {
  id: string;
  title: string;
  body: string;
  accentColor?: string;
  durationSec: number;
  startAt?: string;
  expiresAt?: string;
  enabled: boolean;
  pinned?: boolean;
}

export interface UploadedMediaItem {
  id: string;
  name: string;
  url: string;
  kind: 'image' | 'video';
  size: number;
  uploadedAt: number;
}

export interface DriveMediaItem {
  id: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'video';
  size: number;
  md5Checksum?: string;
  modifiedTime?: string;
  downloadUrl: string;
  localSrc?: string;
}

export interface RssItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  imageUrl: string | null;
  publishedAt?: string;
}

export interface WeatherData {
  city: string;
  temperatureC: number;
  feelsLikeC: number;
  humidity: number;
  weatherCode: number;
  description: string;
  minC: number;
  maxC: number;
  fetchedAt: number;
}

export interface QuoteItem {
  code: string;
  name: string;
  bid: number;
  pctChange: number;
  fetchedAt: number;
}

export type OverlayPosition = 'bottom-right' | 'bottom-left' | 'top-right';
export type RotationDeg = 0 | 90 | 180 | 270;

export interface RemoteCommand {
  type: 'sync' | 'reload' | 'clear_cache' | 'unpair';
  issuedAt: number;
}

export interface DeviceConfig {
  drive: {
    folderUrl: string;
    fileLinks: string[];
    imageDurationSec: number;
    maxFileSizeMB: number;
  };
  uploadedMedia: UploadedMediaItem[];
  notices: NoticeItem[];
  rss: {
    enabled: boolean;
    feeds: string[];
    maxItems: number;
    durationSec: number;
    refreshMinutes: number;
  };
  weather: {
    enabled: boolean;
    city: string;
    lat: number;
    lon: number;
    durationSec: number;
  };
  quotes: {
    enabled: boolean;
    currencies: string[];
    durationSec: number;
  };
  overlay: {
    showClock: boolean;
    qrEnabled: boolean;
    qrLabel: string;
    qrUrl: string;
    position: OverlayPosition;
  };
  playback: {
    interleaveEvery: number;
    maxCacheMB: number;
    fitMode: 'cover' | 'contain';
    videoMuted: boolean;
    order: 'sequential' | 'shuffle';
    rotationDeg: RotationDeg;
  };
  nightMode: {
    enabled: boolean;
    startTime: string;
    endTime: string;
    brightness: number;
  };
}

export interface DeviceDoc {
  id: string;
  ownerUid: string;
  playerUid: string;
  name: string;
  driveApiKey?: string;
  pendingCommand?: RemoteCommand;
  config: DeviceConfig;
  createdAt: number;
  updatedAt: number;
}

export interface DeviceStatus {
  online: boolean;
  ownerUid: string;
  playerUid: string;
  lastSeen: number;
  lastSync: number;
  freeStorageMB: number;
  cacheUsedMB: number;
  currentSlide: string;
  warnings: string[];
}

export type SlideItem =
  | { kind: 'image'; id: string; src: string; name: string; durationSec: number }
  | { kind: 'video'; id: string; src: string; name: string }
  | { kind: 'notice'; id: string; notice: NoticeItem; durationSec: number }
  | { kind: 'news'; id: string; item: RssItem; durationSec: number }
  | { kind: 'weather'; id: string; weather: WeatherData; durationSec: number }
  | { kind: 'quotes'; id: string; quotes: QuoteItem[]; durationSec: number };

export function createDefaultDeviceConfig(): DeviceConfig {
  return {
    drive: {
      folderUrl: '',
      fileLinks: [],
      imageDurationSec: 10,
      maxFileSizeMB: 150,
    },
    uploadedMedia: [],
    notices: [],
    rss: {
      enabled: true,
      feeds: ['https://g1.globo.com/rss/g1/'],
      maxItems: 6,
      durationSec: 12,
      refreshMinutes: 60,
    },
    weather: {
      enabled: true,
      city: 'São Paulo',
      lat: -23.5505,
      lon: -46.6333,
      durationSec: 10,
    },
    quotes: {
      enabled: false,
      currencies: ['USD-BRL', 'EUR-BRL', 'BTC-BRL'],
      durationSec: 10,
    },
    overlay: {
      showClock: true,
      qrEnabled: false,
      qrLabel: '',
      qrUrl: '',
      position: 'bottom-right',
    },
    playback: {
      interleaveEvery: 2,
      maxCacheMB: 500,
      fitMode: 'contain',
      videoMuted: true,
      order: 'sequential',
      rotationDeg: 0,
    },
    nightMode: {
      enabled: false,
      startTime: '22:00',
      endTime: '06:00',
      brightness: 0.02,
    },
  };
}
