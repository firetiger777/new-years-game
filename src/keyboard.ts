/**
 * Phone keyboards cover the bottom of the page instead of shrinking it, which hides the main button.
 * While someone types, publish the part of the screen they can see so styles.css can fit the game inside it.
 */
export function trackKeyboard() {
  const vv = window.visualViewport;
  if (!vv) return;
  const root = document.documentElement;
  const update = () => {
    const el = document.activeElement;
    const field = el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement ? el : null;
    const typing = !!field && matchMedia('(pointer: coarse)').matches;
    root.style.setProperty('--seen', `${vv.height}px`);
    root.style.setProperty('--seen-top', `${vv.offsetTop}px`);
    root.classList.toggle('typing', typing);
    root.classList.toggle('short', typing && vv.height < 560);
    return typing ? field : null;
  };
  const refit = () => update()?.scrollIntoView({ block: 'nearest' });
  vv.addEventListener('resize', refit);
  vv.addEventListener('scroll', update);
  document.addEventListener('focusin', refit);
  document.addEventListener('focusout', update);
}
