(() => {
  const demo = document.getElementById('demo');
  const buttons = demo.querySelectorAll('.switch button');
  const set = v => {
    demo.classList.toggle('messy', v === 'messy');
    buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
  };
  let timer, done = false;
  const play = () => { if (!done) { done = true; timer = setTimeout(() => set('clean'), 900); } };
  if ('IntersectionObserver' in window) new IntersectionObserver(([x], o) => { if (x.isIntersecting) { play(); o.disconnect(); } }, { threshold: .7 }).observe(demo.querySelector('.stage'));
  else play();
  buttons.forEach(b => b.addEventListener('click', () => { done = true; clearTimeout(timer); set(b.dataset.v); }));
})();
