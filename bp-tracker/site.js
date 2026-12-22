// Loaded in <head> without defer so a saved theme applies before the first paint.
{
  const root = document.documentElement;

  // Dark unless the visitor picks light. Same storage key as the main site: a theme picked there holds here too.
  let saved = null;
  try {
    saved = localStorage.getItem('theme');
  } catch {
    // Storage is blocked: stay dark.
  }
  if (saved === 'light' || saved === 'dark') root.dataset.theme = saved;

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.toggle('motion', !calm.matches);

  const clamp = (x) => Math.min(1, Math.max(0, x));

  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.getElementById('theme-toggle');
    const theme = () => root.dataset.theme ?? 'dark';
    // The button shows the icon, and so the label, of the theme it switches to.
    const label = () => {
      toggle.dataset.next = theme() === 'dark' ? 'light' : 'dark';
    };
    toggle.addEventListener('click', () => {
      root.dataset.theme = theme() === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('theme', root.dataset.theme);
      } catch {
        // The choice still holds for this visit.
      }
      label();
    });
    label();
    toggle.hidden = false;

    const scenes = [...document.querySelectorAll('.scene')].map((el) => ({ el, p: null }));
    if (!scenes.length) return;

    const bench = document.querySelector('.bench');
    const chips = [...bench.querySelectorAll('.chip')];
    const from = [...bench.querySelectorAll('.monitor i')];
    const to = [...bench.querySelectorAll('.value')];

    // Each number leaves the monitor's display and lands on the same value in the app.
    const fly = (p) => {
      const base = bench.getBoundingClientRect();
      const moves = chips.map((chip, i) => {
        const a = from[i].getBoundingClientRect();
        const b = to[i].getBoundingClientRect();
        const t = clamp((p - 0.42 - i * 0.12) / 0.26);
        const e = t * t * (3 - 2 * t);
        const x = a.left + (b.left + b.width / 2 - a.left) * e - base.left;
        const y = a.top + (b.top + b.height / 2 - a.top) * e - base.top - Math.sin(Math.PI * e) * 40;
        return { t, x, y, scale: 1.25 - 0.75 * e };
      });
      moves.forEach(({ t, x, y, scale }, i) => {
        chips[i].style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale})`;
        chips[i].style.opacity = Math.min(clamp(t / 0.12), clamp((1 - t) / 0.08));
        to[i].style.opacity = t < 0.96 ? 1 : 0;
      });
    };

    const target = (el) => {
      const { top, height } = el.getBoundingClientRect();
      const y = 'pin' in el.dataset ? -top / (height - innerHeight) : (innerHeight - top) / ((innerHeight + height) / 2);
      return clamp(y);
    };

    // Progress eases toward the scroll position, so a mouse wheel's steps don't show.
    let frame = 0;
    let last = 0;
    const tick = (now) => {
      frame = 0;
      const ease = 1 - Math.exp(-Math.min(now - last, 50) / 90);
      last = now;
      let moving = false;
      for (const scene of scenes) {
        const goal = target(scene.el);
        const next = scene.p === null || Math.abs(goal - scene.p) < 0.001 ? goal : scene.p + (goal - scene.p) * ease;
        if (next !== goal) moving = true;
        if (next === scene.p) continue;
        scene.p = next;
        scene.el.style.setProperty('--p', next.toFixed(4));
        if (scene.el.contains(bench)) fly(next);
      }
      if (moving) queue();
    };
    const queue = () => {
      frame ||= requestAnimationFrame(tick);
    };
    const start = () => {
      root.classList.toggle('motion', !calm.matches);
      for (const scene of scenes) {
        scene.p = null;
        scene.el.style.removeProperty('--p');
      }
      for (const el of [...chips, ...to]) el.removeAttribute('style');
      if (calm.matches) {
        removeEventListener('scroll', queue);
        cancelAnimationFrame(frame);
        frame = 0;
      } else {
        addEventListener('scroll', queue, { passive: true });
        queue();
      }
    };
    calm.addEventListener('change', start);
    addEventListener('resize', start);
    start();
  });
}
