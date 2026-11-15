import { memo } from 'react';

type Kind = 'steam' | 'dust' | 'lamp' | 'stars';

/**
 * CSS-only "loop" for placeholder wallpapers (until real video loops arrive, Q4).
 * Positions are in % of the 16:9 poster, which is cover-fitted like the poster.
 * Transform/opacity animations only; paused when hidden or motion is off.
 */
export const Ambient = memo(function Ambient({ kind }: { kind: Kind }) {
  return (
    <div className="wp-ambient" data-kind={kind}>
      {kind === 'steam' && (
        <>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="amb-steam"
              style={{ left: `${68.5 + i * 0.6}%`, animationDelay: `${i * 1.3}s` }}
            />
          ))}
          <span className="amb-beam" />
        </>
      )}
      {kind === 'dust' &&
        Array.from({ length: 14 }, (_, i) => (
          <span
            key={i}
            className="amb-mote"
            style={{
              left: `${22 + ((i * 37) % 30)}%`,
              top: `${55 + ((i * 23) % 30)}%`,
              animationDelay: `${(i * 0.9) % 7}s`,
              animationDuration: `${9 + (i % 5) * 2}s`,
            }}
          />
        ))}
      {kind === 'lamp' && (
        <>
          <span className="amb-lamp" />
          {Array.from({ length: 6 }, (_, i) => (
            <span
              key={i}
              className="amb-twinkle"
              style={{
                left: `${10 + i * 2.4}%`,
                top: `${52 + ((i * 7) % 10)}%`,
                animationDelay: `${i * 0.7}s`,
              }}
            />
          ))}
        </>
      )}
      {kind === 'stars' && (
        <>
          {Array.from({ length: 10 }, (_, i) => (
            <span
              key={i}
              className="amb-star"
              style={{
                left: `${9.5 + ((i * 97) % 350) / 19.2}%`,
                top: `${20 + ((i * 53) % 330) / 10.8}%`,
                animationDelay: `${(i * 0.8) % 5}s`,
              }}
            />
          ))}
          <span className="amb-screen" />
          <span className="amb-blink-eye" />
        </>
      )}
    </div>
  );
});
