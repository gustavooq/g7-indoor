import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { SlideRenderer } from '../SlideRenderer';
import type { SlideItem } from '../../types/models';

describe('SlideRenderer', () => {
  it('renders typographic news card cleanly when imageUrl is null', () => {
    const slide: SlideItem = {
      kind: 'news',
      id: 'news-1',
      durationSec: 12,
      item: {
        id: 'n1',
        title: 'Manchete do Dia sem Imagem',
        summary: 'Resumo limpo da notícia do Google News.',
        source: 'Google News',
        imageUrl: null,
      },
    };
    const { getByText, queryByRole } = render(
      <SlideRenderer slide={slide} onComplete={vi.fn()} />
    );
    expect(getByText('Manchete do Dia sem Imagem')).toBeTruthy();
    expect(queryByRole('img')).toBeNull();
  });

  it('triggers onComplete watchdog when video fires error and cleans up decoder on unmount', () => {
    const onComplete = vi.fn();
    const pauseSpy = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    const loadSpy = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});

    const slide: SlideItem = {
      kind: 'video',
      id: 'v1',
      name: 'promo.mp4',
      src: 'file:///promo.mp4',
    };
    const { container, unmount } = render(
      <SlideRenderer slide={slide} onComplete={onComplete} />
    );
    const video = container.querySelector('video')!;
    expect(video).toBeTruthy();

    fireEvent.error(video);
    expect(onComplete).toHaveBeenCalledTimes(1);

    unmount();
    expect(pauseSpy).toHaveBeenCalled();
    expect(loadSpy).toHaveBeenCalled();

    pauseSpy.mockRestore();
    loadSpy.mockRestore();
  });
});
