// Finger gestures for sheets, carried over from Plate.
// Pull down on a sheet's top bar to close it, like any iPhone sheet.
export function pullToClose(box, close) {
  let from = null;
  let dy = 0;
  let at = 0;
  box.addEventListener('touchstart', (e) => {
    from = e.touches.length === 1 && !box.dataset.keep && e.target.closest('.sheet-top') ? e.touches[0].clientY : null;
    dy = 0;
    at = e.timeStamp;
  }, { passive: true });
  box.addEventListener('touchmove', (e) => {
    if (from === null) return;
    dy = Math.max(0, e.touches[0].clientY - from);
    if (dy < 4) return;
    e.preventDefault();
    box.style.transition = 'none';
    box.style.transform = `translateY(${dy}px)`;
  }, { passive: false });
  const end = (e) => {
    if (from === null) return;
    from = null;
    box.style.transition = '';
    box.style.transform = '';
    const fast = dy / Math.max(1, e.timeStamp - at) > 0.6;
    if (e.type === 'touchend' && (dy > 110 || (dy > 40 && fast))) close();
  };
  box.addEventListener('touchend', end);
  box.addEventListener('touchcancel', end);
}

// Keeps sheets and their buttons above the iPhone keyboard, which covers the page instead of resizing it.
export function keyboardRoom() {
  const view = window.visualViewport;
  if (!view) return;
  const fit = () => {
    const covered = innerHeight - view.height - view.offsetTop;
    const up = innerHeight - view.height > 120 && view.scale < 1.05;
    const { style } = document.documentElement;
    style.setProperty('--covered', up ? `${Math.max(0, Math.round(covered))}px` : '0px');
    style.setProperty('--seen', up ? `${Math.round(view.height)}px` : '100dvh');
    document.documentElement.classList.toggle('typing', up);
  };
  view.addEventListener('resize', fit);
  view.addEventListener('scroll', fit);
}
