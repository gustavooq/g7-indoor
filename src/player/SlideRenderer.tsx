import { useEffect, useRef } from 'react';
import { CloudSun, Newspaper, Megaphone, TrendingUp } from 'lucide-react';
import type { SlideItem } from '../types/models';

interface Props {
  slide: SlideItem;
  fitMode?: 'cover' | 'contain';
  videoMuted?: boolean;
  onComplete: () => void;
}

export function SlideRenderer({
  slide,
  fitMode = 'contain',
  videoMuted = true,
  onComplete,
}: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);

  const triggerComplete = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  };

  useEffect(() => {
    completedRef.current = false;

    if (slide.kind === 'video') {
      const v = videoRef.current;
      // Safety watchdog: skip if video stalls or fails to advance
      const maxWatchdog = window.setTimeout(triggerComplete, 180_000);
      return () => {
        window.clearTimeout(maxWatchdog);
        if (v) {
          v.pause();
          v.removeAttribute('src');
          v.load();
        }
      };
    }

    const timer = window.setTimeout(triggerComplete, slide.durationSec * 1000);
    return () => window.clearTimeout(timer);
  }, [slide.id]);

  const fitClass = fitMode === 'cover' ? 'object-cover' : 'object-contain';

  if (slide.kind === 'image') {
    return (
      <div className="w-full h-full bg-black flex items-center justify-center">
        <img
          src={slide.src}
          alt={slide.name}
          onError={triggerComplete}
          className={`w-full h-full ${fitClass}`}
        />
      </div>
    );
  }

  if (slide.kind === 'video') {
    return (
      <div className="w-full h-full bg-black flex items-center justify-center">
        <video
          ref={videoRef}
          src={slide.src}
          autoPlay
          muted={videoMuted}
          playsInline
          onEnded={triggerComplete}
          onError={triggerComplete}
          onStalled={() => window.setTimeout(triggerComplete, 8000)}
          className={`w-full h-full ${fitClass}`}
        />
      </div>
    );
  }

  if (slide.kind === 'notice') {
    const accent = slide.notice.accentColor || '#0284c7';
    return (
      <div
        className="w-full h-full flex flex-col justify-center px-16 py-12 text-white"
        style={{
          background: `radial-gradient(circle at top right, ${accent}55, #020617 70%)`,
        }}
      >
        <div className="inline-flex items-center gap-3 text-sky-300 uppercase tracking-widest text-xl font-semibold mb-6">
          <Megaphone className="w-7 h-7" />
          <span>Aviso Importante</span>
        </div>
        <h1 className="text-6xl font-bold leading-tight mb-8 max-w-5xl">
          {slide.notice.title}
        </h1>
        <p className="text-3xl text-slate-200 leading-relaxed max-w-5xl whitespace-pre-line">
          {slide.notice.body}
        </p>
      </div>
    );
  }

  if (slide.kind === 'news') {
    const { item } = slide;
    if (item.imageUrl) {
      return (
        <div className="w-full h-full grid grid-cols-12 bg-slate-950 text-white">
          <div className="col-span-5 h-full bg-slate-900 overflow-hidden">
            <img
              src={item.imageUrl}
              alt={item.title}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="col-span-7 flex flex-col justify-center px-14 py-12">
            <div className="inline-flex items-center gap-2 text-amber-400 uppercase tracking-widest text-lg font-semibold mb-4">
              <Newspaper className="w-6 h-6" />
              <span>{item.source}</span>
            </div>
            <h1 className="text-5xl font-bold leading-tight mb-6">{item.title}</h1>
            {item.summary && (
              <p className="text-2xl text-slate-300 leading-relaxed line-clamp-5">
                {item.summary}
              </p>
            )}
          </div>
        </div>
      );
    }

    // Typographic fallback when RSS has no image (e.g. Google News RSS)
    return (
      <div className="w-full h-full bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 flex flex-col justify-center px-20 py-14 text-white">
        <div className="inline-flex items-center gap-3 text-amber-400 uppercase tracking-widest text-xl font-semibold mb-6">
          <Newspaper className="w-7 h-7" />
          <span>Notícias do Dia • {item.source}</span>
        </div>
        <h1 className="text-6xl font-bold leading-tight mb-8 max-w-5xl">
          {item.title}
        </h1>
        {item.summary && (
          <p className="text-3xl text-slate-300 leading-relaxed max-w-5xl">
            {item.summary}
          </p>
        )}
      </div>
    );
  }

  if (slide.kind === 'weather') {
    const { weather } = slide;
    return (
      <div className="w-full h-full bg-gradient-to-br from-sky-950 via-slate-950 to-blue-950 flex items-center justify-between px-20 text-white">
        <div>
          <div className="inline-flex items-center gap-3 text-sky-300 uppercase tracking-widest text-xl font-semibold mb-4">
            <CloudSun className="w-8 h-8" />
            <span>Previsão do Tempo</span>
          </div>
          <h1 className="text-6xl font-bold mb-3">{weather.city}</h1>
          <p className="text-3xl text-slate-300 mb-8">{weather.description}</p>
          <div className="flex gap-10 text-2xl text-slate-200">
            <span>Sensação: <strong>{weather.feelsLikeC}°C</strong></span>
            <span>Umidade: <strong>{weather.humidity}%</strong></span>
            <span>Mín {weather.minC}° / Máx {weather.maxC}°</span>
          </div>
        </div>
        <div className="text-[11rem] font-extrabold tracking-tight text-sky-200 leading-none">
          {weather.temperatureC}°
        </div>
      </div>
    );
  }

  // Quotes slide
  return (
    <div className="w-full h-full bg-gradient-to-br from-emerald-950 via-slate-950 to-slate-900 flex flex-col justify-center px-20 text-white">
      <div className="inline-flex items-center gap-3 text-emerald-400 uppercase tracking-widest text-xl font-semibold mb-8">
        <TrendingUp className="w-7 h-7" />
        <span>Cotações Agora</span>
      </div>
      <div className="grid grid-cols-3 gap-8">
        {slide.quotes.map((q) => (
          <div key={q.code} className="bg-white/5 border border-white/10 rounded-3xl p-8">
            <div className="text-xl text-slate-400 mb-2">{q.name} ({q.code})</div>
            <div className="text-5xl font-bold mb-3">
              R$ {q.bid.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className={`text-2xl font-semibold ${q.pctChange >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {q.pctChange >= 0 ? '+' : ''}{q.pctChange.toFixed(2)}%
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
