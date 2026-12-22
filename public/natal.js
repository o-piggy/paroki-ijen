// Tema Natal: salju turun di header + tombol ganti tema (disimpan di localStorage).
(() => {
  const root = document.documentElement;
  const btn = document.getElementById('btn-theme');
  const canvas = document.getElementById('snow');
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let flakes = [], raf = 0;

  function resize() {
    const r = canvas.getBoundingClientRect();
    canvas.width = r.width * devicePixelRatio;
    canvas.height = r.height * devicePixelRatio;
    const n = Math.round(r.width / 14);
    flakes = Array.from({ length: n }, () => ({
      x: Math.random() * canvas.width, y: Math.random() * canvas.height,
      r: (Math.random() * 2 + .8) * devicePixelRatio, s: Math.random() * .6 + .3, d: Math.random() * Math.PI * 2,
    }));
  }
  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (const f of flakes) {
      f.y += f.s * devicePixelRatio; f.d += .01; f.x += Math.sin(f.d) * .4;
      if (f.y > canvas.height) { f.y = -5; f.x = Math.random() * canvas.width; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    }
    raf = requestAnimationFrame(tick);
  }
  function apply() {
    const natal = root.classList.contains('theme-natal');
    btn.textContent = natal ? 'Tema: Natal' : 'Tema: Biasa';
    cancelAnimationFrame(raf);
    if (natal && !reduce) { resize(); tick(); }
  }
  btn.addEventListener('click', () => {
    const natal = root.classList.toggle('theme-natal');
    localStorage.setItem('theme', natal ? 'natal' : 'default');
    apply();
  });
  addEventListener('resize', () => { if (root.classList.contains('theme-natal') && !reduce) resize(); });
  apply();
})();
