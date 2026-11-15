import { useEffect, useState } from 'react';
import { useMotionPrefs } from '../../motion/useMotionPrefs';
import { durMs } from '../../motion/tokens';

const LINE = 'authenticating... (kneading the server)';

/**
 * The ONE loader in the app (AUTH-04 AC1): the line types itself while the
 * mascot's tail swishes; loops gently if login takes longer than a second.
 */
export function LoginLoader() {
  const { reduced } = useMotionPrefs();
  const [n, setN] = useState(reduced ? LINE.length : 0);
  useEffect(() => {
    if (reduced) return;
    const t = setInterval(
      () => setN((x) => (x >= LINE.length + 12 ? 14 : x + 1)),
      durMs.typeChar / 2,
    );
    return () => clearInterval(t);
  }, [reduced]);
  return (
    <p role="status" className="text-accent">
      <span className="sr-only">logging in</span>
      <span aria-hidden="true">
        {LINE.slice(0, Math.min(n, LINE.length))}
        <span className="caret-blink">▌</span>
      </span>
    </p>
  );
}
