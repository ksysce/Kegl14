/* тема, параллакс фона, нижняя панель, появление блоков */
(() => {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const paint = () => document.querySelector('meta[name=theme-color]').content = root.dataset.theme === 'dark' ? '#0e0b22' : '#f3f1ff';
  paint();
  document.getElementById('theme').addEventListener('click', e => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    const apply = () => { root.dataset.theme = next; paint(); try { localStorage.setItem('k14_theme', next); } catch {} };
    if (!document.startViewTransition || still.matches) return apply();
    const r = e.currentTarget.getBoundingClientRect();
    root.style.setProperty('--x', r.left + r.width / 2 + 'px');
    root.style.setProperty('--y', r.top + r.height / 2 + 'px');
    root.classList.add('theming');
    document.startViewTransition(apply).finished.finally(() => root.classList.remove('theming'));
  });

  let queued = false;
  const move = () => {
    queued = false;
    root.style.setProperty('--p1', -((scrollY * .18) % 220) + 'px');
    root.style.setProperty('--p2', -((scrollY * .42) % 320) + 'px');
  };
  addEventListener('scroll', () => { if (!queued && !still.matches) { queued = true; requestAnimationFrame(move); } }, { passive: true });

  const typing = t => t.matches?.('textarea, input:not([type=checkbox]):not([type=file])');
  addEventListener('focusin', e => { if (matchMedia('(pointer: coarse)').matches && typing(e.target)) document.body.classList.add('typing'); });
  addEventListener('focusout', () => document.body.classList.remove('typing'));

  if ('IntersectionObserver' in window && !still.matches) {
    const seen = new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); seen.unobserve(x.target); } }), { threshold: .2 });
    document.querySelectorAll('.tool').forEach((n, i) => { n.classList.add('reveal'); n.style.transitionDelay = i * 80 + 'ms'; seen.observe(n); setTimeout(() => n.style.transitionDelay = '0ms', 900); });
  }
})();
