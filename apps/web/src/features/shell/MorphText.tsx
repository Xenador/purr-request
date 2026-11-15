import { useEffect, useRef, useState } from 'react';
import { useMotionPrefs } from '../../motion/useMotionPrefs';

/**
 * Greeting morph at slot change: old letters fade out, new letters type in
 * (design.md §7.3). Reduced motion: instant swap.
 */
export function MorphText({ text }: { text: string }) {
  const { reduced } = useMotionPrefs();
  const [shown, setShown] = useState(text);
  const [fading, setFading] = useState(false);
  const prev = useRef(text);

  useEffect(() => {
    if (text === prev.current) return;
    prev.current = text;
    if (reduced) {
      setShown(text);
      return;
    }
    setFading(true);
    let i = 0;
    let typer: ReturnType<typeof setInterval> | undefined;
    const t = setTimeout(() => {
      setFading(false);
      setShown('');
      typer = setInterval(() => {
        i += 2;
        setShown(text.slice(0, i));
        if (i >= text.length) clearInterval(typer);
      }, 30);
    }, 400);
    return () => {
      clearTimeout(t);
      if (typer) clearInterval(typer);
      setShown(text);
      setFading(false);
    };
  }, [text, reduced]);

  return (
    <>
      <span className="sr-only">{text}</span>
      <span
        aria-hidden="true"
        className="transition-opacity duration-300"
        style={{ opacity: fading ? 0 : 1 }}
      >
        {shown}
      </span>
    </>
  );
}
