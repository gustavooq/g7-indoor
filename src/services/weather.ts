import type { WeatherData } from '../types/models';
import { httpGetJson } from './http';

const WMO_PT: Record<number, string> = {
  0: 'Céu limpo',
  1: 'Predominantemente limpo',
  2: 'Parcialmente nublado',
  3: 'Nublado',
  45: 'Neblina',
  48: 'Nevoeiro',
  51: 'Garoa leve',
  53: 'Garoa moderada',
  55: 'Garoa forte',
  61: 'Chuva leve',
  63: 'Chuva moderada',
  65: 'Chuva forte',
  80: 'Pancadas de chuva',
  81: 'Pancadas moderadas',
  82: 'Pancadas fortes',
  95: 'Tempestade',
};

export interface OpenMeteoRaw {
  current: {
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    weather_code: number;
  };
  daily: {
    temperature_2m_min: number[];
    temperature_2m_max: number[];
  };
}

export function mapOpenMeteoResponse(city: string, data: OpenMeteoRaw): WeatherData {
  const code = data.current.weather_code;
  return {
    city,
    temperatureC: Math.round(data.current.temperature_2m),
    feelsLikeC: Math.round(data.current.apparent_temperature),
    humidity: Math.round(data.current.relative_humidity_2m),
    weatherCode: code,
    description: WMO_PT[code] || 'Tempo variável',
    minC: Math.round(data.daily.temperature_2m_min[0] ?? data.current.temperature_2m),
    maxC: Math.round(data.daily.temperature_2m_max[0] ?? data.current.temperature_2m),
    fetchedAt: Date.now(),
  };
}

export async function fetchWeather(
  city: string,
  lat: number,
  lon: number
): Promise<WeatherData> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code&daily=temperature_2m_min,temperature_2m_max&timezone=auto&forecast_days=1`;
  const raw = await httpGetJson<OpenMeteoRaw>(url);
  return mapOpenMeteoResponse(city, raw);
}

export async function searchCities(
  query: string
): Promise<Array<{ name: string; admin1?: string; country: string; lat: number; lon: number }>> {
  if (!query.trim()) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.trim())}&count=6&language=pt&format=json`;
  const raw = await httpGetJson<{
    results?: Array<{ name: string; admin1?: string; country: string; latitude: number; longitude: number }>;
  }>(url);
  return (raw.results || []).map((r) => ({
    name: r.name,
    admin1: r.admin1,
    country: r.country,
    lat: r.latitude,
    lon: r.longitude,
  }));
}
