// Efeitos animados na logo JM, escolhidos pelo administrador (Natal, Ano Novo...).
export const EFEITOS = [
  { id: 'nenhum', nome: 'Sem efeito', icone: '○', descricao: 'Logo prateada, sem animação.' },
  { id: 'brilho', nome: 'Brilho prateado', icone: '✦', descricao: 'Um reflexo de luz passa pela logo.' },
  { id: 'natal', nome: 'Natal', icone: '🎄', descricao: 'Gorro de Papai Noel, neve caindo e brilho vermelho e verde.' },
  { id: 'anonovo', nome: 'Ano Novo', icone: '🎆', descricao: 'Logo dourada com faíscas de fogos.' },
  { id: 'blackfriday', nome: 'Black Friday', icone: '🔥', descricao: 'Pulso vermelho e reflexo de luz.' },
  { id: 'namorados', nome: 'Dia dos Namorados', icone: '❤️', descricao: 'Corações subindo ao redor da logo.' },
  { id: 'carnaval', nome: 'Carnaval', icone: '🎉', descricao: 'Confetes coloridos caindo.' },
  { id: 'pais', nome: 'Dia dos Pais', icone: '👑', descricao: 'Coroa dourada com brilho.' },
];

const reduzMovimento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const GORRO = `<svg class="efeito-gorro" viewBox="0 0 120 100" aria-hidden="true">
  <path d="M14 78 C 30 30, 70 6, 104 30 C 92 36, 88 52, 92 70 Z" fill="#C21F2F"/>
  <path d="M14 78 C 30 30, 70 6, 104 30" fill="none" stroke="#8E1522" stroke-width="3" opacity=".5"/>
  <rect x="4" y="68" width="96" height="22" rx="11" fill="#F5F5F5"/>
  <circle cx="104" cy="30" r="12" fill="#F5F5F5"/>
</svg>`;

/** Aplica o efeito na logo. `alvo` é o elemento .logo (com a <img> dentro). Devolve uma função para parar. */
export function aplicarEfeito(alvo, efeito, { area } = {}) {
  if (!alvo) return () => {};
  alvo._pararEfeito?.();
  alvo.querySelectorAll('.efeito-camada, .efeito-gorro, .efeito-reflexo').forEach((n) => n.remove());
  [...alvo.classList].filter((c) => c.startsWith('efeito-')).forEach((c) => alvo.classList.remove(c));
  if (!efeito || efeito === 'nenhum') return () => {};

  alvo.classList.add('efeito-' + efeito);
  const img = alvo.querySelector('img');

  // Reflexo de luz recortado no formato da logo (máscara com a própria imagem).
  if (['brilho', 'anonovo', 'blackfriday', 'pais', 'natal'].includes(efeito) && img) {
    const r = document.createElement('span');
    r.className = 'efeito-reflexo';
    const url = `url("${img.currentSrc || img.src}")`;
    r.style.webkitMaskImage = url;
    r.style.maskImage = url;
    alvo.appendChild(r);
  }
  if (efeito === 'natal') alvo.insertAdjacentHTML('beforeend', GORRO);

  // Partículas (neve, faíscas, corações, confete) num canvas por cima da área.
  const particulas = { natal: 'neve', anonovo: 'faisca', namorados: 'coracao', carnaval: 'confete' }[efeito];
  if (!particulas || reduzMovimento()) return () => {};

  const palco = area || alvo;
  const cv = document.createElement('canvas');
  cv.className = 'efeito-camada';
  cv.setAttribute('aria-hidden', 'true');
  palco.appendChild(cv);
  const g = cv.getContext('2d');
  let w = 0, h = 0, dpr = 1;
  const medir = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = palco.clientWidth; h = palco.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  medir();
  const ro = new ResizeObserver(medir);
  ro.observe(palco);

  const cores = ['#C21F2F', '#F2C14E', '#A9D6EF', '#FFFFFF', '#5CC97B', '#FF7AC8'];
  const centro = () => {
    const a = alvo.getBoundingClientRect(), p = palco.getBoundingClientRect();
    return { x: a.left - p.left + a.width / 2, y: a.top - p.top + a.height / 2, r: Math.max(a.width, a.height) / 2 };
  };
  const novo = (inicio) => {
    const c = centro();
    switch (particulas) {
      case 'neve':
        return { x: Math.random() * w, y: inicio ? Math.random() * h : -6, vx: (Math.random() - 0.5) * 0.3, vy: 0.35 + Math.random() * 0.6, r: 1 + Math.random() * 2.2, a: 0.5 + Math.random() * 0.5 };
      case 'confete':
        return { x: Math.random() * w, y: inicio ? Math.random() * h : -8, vx: (Math.random() - 0.5) * 0.6, vy: 0.6 + Math.random() * 0.9, r: 2 + Math.random() * 2.5, a: 1, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.2, cor: cores[(Math.random() * cores.length) | 0] };
      case 'coracao':
        return { x: c.x + (Math.random() - 0.5) * c.r * 2.4, y: c.y + c.r * (0.4 + Math.random() * 0.6), vx: (Math.random() - 0.5) * 0.25, vy: -(0.25 + Math.random() * 0.4), r: 3 + Math.random() * 4, a: 0, vida: 0, max: 160 + Math.random() * 120 };
      case 'faisca': {
        const ang = Math.random() * Math.PI * 2, vel = 0.4 + Math.random() * 1.4;
        return { x: c.x, y: c.y - c.r * 0.3, vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel, r: 1 + Math.random() * 1.6, a: 1, vida: 0, max: 50 + Math.random() * 50, cor: Math.random() < 0.7 ? '#F2C14E' : '#FFFFFF' };
      }
    }
  };
  const qtd = { neve: 70, confete: 45, coracao: 10, faisca: 0 }[particulas];
  const lista = Array.from({ length: qtd }, () => novo(true));
  let quadro, t = 0;

  const coracao = (x, y, s) => {
    g.beginPath();
    g.moveTo(x, y + s * 0.3);
    g.bezierCurveTo(x, y - s * 0.3, x - s, y - s * 0.3, x - s, y + s * 0.2);
    g.bezierCurveTo(x - s, y + s * 0.7, x, y + s, x, y + s * 1.25);
    g.bezierCurveTo(x, y + s, x + s, y + s * 0.7, x + s, y + s * 0.2);
    g.bezierCurveTo(x + s, y - s * 0.3, x, y - s * 0.3, x, y + s * 0.3);
    g.fill();
  };

  const passo = () => {
    t++;
    g.clearRect(0, 0, w, h);
    if (particulas === 'faisca' && t % 70 === 1) for (let i = 0; i < 26; i++) lista.push(novo());
    for (let i = lista.length - 1; i >= 0; i--) {
      const p = lista[i];
      p.x += p.vx; p.y += p.vy;
      if (particulas === 'neve') p.x += Math.sin((t + i * 20) / 60) * 0.2;
      if (particulas === 'faisca') { p.vy += 0.015; p.vida++; p.a = 1 - p.vida / p.max; }
      if (particulas === 'coracao') { p.vida++; p.a = Math.min(1, p.vida / 30) * Math.max(0, 1 - p.vida / p.max); }
      if (particulas === 'confete') p.rot += p.vr;
      const morto = p.y > h + 10 || p.x < -10 || p.x > w + 10 || (p.max && p.vida >= p.max);
      if (morto) { if (particulas === 'faisca') lista.splice(i, 1); else lista[i] = novo(false); continue; }
      g.globalAlpha = Math.max(0, p.a);
      if (particulas === 'neve') { g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
      else if (particulas === 'faisca') { g.fillStyle = p.cor; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
      else if (particulas === 'coracao') { g.fillStyle = '#E8384F'; coracao(p.x, p.y, p.r); }
      else { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.cor; g.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); g.restore(); }
    }
    g.globalAlpha = 1;
    quadro = requestAnimationFrame(passo);
  };
  quadro = requestAnimationFrame(passo);

  const parar = () => { cancelAnimationFrame(quadro); ro.disconnect(); cv.remove(); };
  alvo._pararEfeito = parar;
  return parar;
}
