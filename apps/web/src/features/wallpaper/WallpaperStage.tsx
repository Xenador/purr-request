import { memo, useEffect, useRef, useState } from 'react';
import { nextSlot, type ThemeId, type TimeSlot } from '@purr/shared';
import { useMotionPrefs } from '../../motion/useMotionPrefs';
import { durMs } from '../../motion/tokens';
import { useUiStore, VIEW_ORDER } from '../../stores/uiStore';
import { Ambient } from './Ambient';
import { preloadWallpaper } from './preload';
import { msToNextSlot, useTimeSlot } from './useTimeSlot';
import { pickSources, useWallpaperSource, type WallpaperSource } from './useWallpaperSource';
import { entryFor } from './manifest';

interface Layer {
  key: number;
  slot: TimeSlot;
  theme: ThemeId;
  ready: boolean;
}

const PRELOAD_LEAD_MS = 5 * 60_000;

/**
 * Live wallpaper (live-wallpapers.md §4): poster → video, crossfading between
 * slots over 2 s. Also renders the readability scrim (z-10) and ambient tint
 * (z-20). Entirely decorative: aria-hidden.
 */
export const WallpaperStage = memo(function WallpaperStage({ theme }: { theme: ThemeId }) {
  const slot = useTimeSlot();
  const source = useWallpaperSource(theme, slot);
  const { reduced } = useMotionPrefs();
  const view = useUiStore((s) => s.view);
  const [layers, setLayers] = useState<Layer[]>(() => [{ key: 0, slot, theme, ready: true }]);
  const inner = useRef<HTMLDivElement>(null);

  // Slot/theme change → add a layer on top; it fades in once it can show.
  useEffect(() => {
    setLayers((ls) => {
      const top = ls[ls.length - 1];
      if (top && top.slot === slot && top.theme === theme) return ls;
      const sameMedia = top && entryFor(top.theme, top.slot) === entryFor(theme, slot);
      if (sameMedia && top) return [...ls.slice(0, -1), { ...top, slot, theme }];
      return [...ls.slice(-1), { key: (top?.key ?? 0) + 1, slot, theme, ready: false }];
    });
  }, [slot, theme]);

  // After a crossfade completes, drop the layers underneath.
  const topReady = layers[layers.length - 1]?.ready;
  useEffect(() => {
    if (!topReady || layers.length < 2) return;
    const t = setTimeout(
      () => setLayers((ls) => ls.slice(-1)),
      reduced ? 0 : durMs.wallpaper + 100,
    );
    return () => clearTimeout(t);
  }, [topReady, layers.length, reduced]);

  // Preload the next slot ≥ 5 minutes before the boundary (WALL-02 AC2).
  useEffect(() => {
    const lead = Math.max(0, msToNextSlot() - PRELOAD_LEAD_MS);
    const t = setTimeout(() => {
      preloadWallpaper(
        pickSources(entryFor(theme, nextSlot(slot)), {
          motion: source.motion,
          lowRes: window.innerWidth < 1280,
          portrait: false,
        }),
      );
    }, lead);
    return () => clearTimeout(t);
  }, [slot, theme, source.motion]);

  // Pause everything when hidden (WALL-04 AC1, design.md §7.2).
  useEffect(() => {
    const onVis = () => {
      const hidden = document.hidden;
      document.documentElement.dataset.hidden = String(hidden);
      document.querySelectorAll<HTMLVideoElement>('video[data-wallpaper]').forEach((v) => {
        if (hidden) v.pause();
        else void v.play().catch(() => undefined);
      });
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Optional desktop pointer parallax: scale 1.04, ±1% (rAF-throttled, CSS vars only).
  useEffect(() => {
    const el = inner.current;
    if (!el || reduced || !window.matchMedia('(pointer: fine)').matches) return;
    let frame = 0;
    let px = 0;
    let py = 0;
    const onMove = (e: PointerEvent) => {
      px = (e.clientX / window.innerWidth - 0.5) * -2;
      py = (e.clientY / window.innerHeight - 0.5) * -2;
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          el.style.setProperty('--wp-px', px.toFixed(3));
          el.style.setProperty('--wp-py', py.toFixed(3));
        });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (frame) cancelAnimationFrame(frame);
      el.style.removeProperty('--wp-px');
      el.style.removeProperty('--wp-py');
    };
  }, [reduced]);

  const entry = source.entry;
  const viewShift = reduced ? 0 : VIEW_ORDER.indexOf(view) * -1;

  return (
    <div className="wp-stage" aria-hidden="true" data-reduced={reduced || undefined}>
      <div ref={inner} className="wp-inner" style={{ '--wp-vx': viewShift } as React.CSSProperties}>
        {layers.map((l, i) => (
          <WallpaperLayer
            key={l.key}
            slot={l.slot}
            theme={l.theme}
            visible={l.ready || i === 0}
            reduced={reduced}
            onReady={() =>
              setLayers((ls) =>
                ls.map((x) => (x.key === l.key && !x.ready ? { ...x, ready: true } : x)),
              )
            }
          />
        ))}
      </div>
      <div
        className="wp-scrim"
        style={{ '--scrim': entry?.scrimOpacity ?? 0.35 } as React.CSSProperties}
      />
      <div className="wp-tint" />
    </div>
  );
});

interface LayerProps {
  slot: TimeSlot;
  theme: ThemeId;
  visible: boolean;
  reduced: boolean;
  onReady: () => void;
}

function WallpaperLayer({ slot, theme, visible, reduced, onReady }: LayerProps) {
  const src: WallpaperSource = useWallpaperSource(theme, slot);
  const [posterFailed, setPosterFailed] = useState(false);
  const [videoOn, setVideoOn] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const readyFired = useRef(false);
  const ready = () => {
    if (!readyFired.current) {
      readyFired.current = true;
      onReady();
    }
  };
  const posterUrl = src.poster.svg ?? src.poster.jpg;
  const hasPoster = Boolean(posterUrl || src.poster.avif) && !posterFailed;

  // No poster at all → the gradient is the wallpaper; show immediately.
  useEffect(() => {
    if (!hasPoster) ready();
  });

  const showVideo = src.videos.length > 0 && !videoFailed;

  return (
    <div
      className="wp-layer"
      data-visible={visible}
      style={{
        background: `radial-gradient(120% 90% at 50% 30%, ${src.entry?.dominantColor ?? 'var(--c-fallback-a)'}, var(--c-fallback-b))`,
        transitionDuration: reduced ? `${durMs.reducedFade}ms` : `${durMs.wallpaper}ms`,
      }}
    >
      {hasPoster && (
        <picture>
          {src.poster.avif && <source srcSet={src.poster.avif} type="image/avif" />}
          <img
            className="wp-media"
            src={posterUrl ?? src.poster.avif}
            alt=""
            decoding="async"
            fetchPriority="high"
            onLoad={ready}
            onError={() => setPosterFailed(true)}
          />
        </picture>
      )}
      {showVideo && (
        <video
          className="wp-media wp-video"
          data-wallpaper=""
          data-on={videoOn}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden="true"
          onCanPlayThrough={(e) => {
            ready();
            void e.currentTarget.play().catch(() => setVideoFailed(true));
          }}
          onPlaying={() => setVideoOn(true)}
          onError={() => {
            if (import.meta.env.DEV)
              console.warn(`[wallpaper] video failed for ${slot}; keeping poster`);
            setVideoFailed(true);
          }}
        >
          {src.videos.map((v) => (
            <source key={v.src} src={v.src} type={v.type} />
          ))}
        </video>
      )}
      {src.entry?.ambient && src.motion && !showVideo && <Ambient kind={src.entry.ambient} />}
    </div>
  );
}
