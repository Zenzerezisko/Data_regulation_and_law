type LoopOptions = { fps: number };

/**
 * requestAnimationFrame loop with a frame-rate cap. It asks for no frames at
 * all while the tab is hidden, so a background tab costs nothing.
 * `draw` receives the time in milliseconds. Returns a stop function.
 */
export function startLoop(draw: (time: number) => void, { fps }: LoopOptions) {
  const interval = 1000 / fps;
  let handle = 0;
  let last = -Infinity;
  let running = false;

  const tick = (time: number) => {
    handle = 0;
    if (!running) return;
    // Small tolerance so 60 Hz screens are not rounded down to 30 fps.
    if (time - last >= interval - 2) { last = time; draw(time); }
    handle = requestAnimationFrame(tick);
  };
  const resume = () => { if (!running) { running = true; handle = requestAnimationFrame(tick); } };
  const pause = () => { running = false; if (handle) cancelAnimationFrame(handle); handle = 0; };
  const onVisibility = () => (document.hidden ? pause() : resume());

  document.addEventListener('visibilitychange', onVisibility);
  if (!document.hidden) resume();
  return () => { pause(); document.removeEventListener('visibilitychange', onVisibility); };
}
