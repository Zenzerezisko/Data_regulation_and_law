import { useEffect, useState } from 'react';

const KEY = 'northstar-motion';
const EVENT = 'northstar-motion-change';

/** The Settings switch, saved on this device. */
export function motionSetting(): 'reduced' | 'system' {
  try { return localStorage.getItem(KEY) === 'reduced' ? 'reduced' : 'system'; } catch { return 'system'; }
}
export function setMotionSetting(value: 'reduced' | 'system') {
  try { localStorage.setItem(KEY, value); } catch { /* private mode: keep for this page only */ }
  document.documentElement.dataset.motion = value;
  window.dispatchEvent(new Event(EVENT));
}

const media = (query: string) => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query) : undefined);

/** True when the system asks for less motion, or the user switched it off here. */
export function useReducedMotion() {
  const read = () => motionSetting() === 'reduced' || Boolean(media('(prefers-reduced-motion: reduce)')?.matches);
  const [reduced, setReduced] = useState(read);
  useEffect(() => {
    const update = () => setReduced(read());
    const query = media('(prefers-reduced-motion: reduce)');
    query?.addEventListener?.('change', update);
    window.addEventListener(EVENT, update);
    return () => { query?.removeEventListener?.('change', update); window.removeEventListener(EVENT, update); };
  }, []);
  return reduced;
}

/** Phones and small tablets get fewer dots and a 30 fps cap. */
export function isSmallScreen() {
  return Boolean(media('(max-width: 720px)')?.matches || media('(pointer: coarse)')?.matches);
}
