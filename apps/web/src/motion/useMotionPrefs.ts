/**
 * Motion is ALWAYS on: neither an in-app toggle nor the OS `prefers-reduced-motion`
 * setting turns it down (D-029, product owner). The `reduced` variants stay in the
 * code so this can be switched back in one place.
 */
export function useMotionPrefs(): { reduced: boolean } {
  return { reduced: false };
}
