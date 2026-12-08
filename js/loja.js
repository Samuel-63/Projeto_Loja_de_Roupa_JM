// Site do cliente: catálogo, sacola e finalização pelo WhatsApp.
import { abrirArmazenamento, prepararImagens, urlImagem, completar } from './armazenamento.js';
import { aplicarEfeito } from './efeitos.js';
import {
  dinheiro, esc, soDigitos, formatarCep, precoFinal, descontoDoProduto, calcularTotais, cupomValido,
  buscarCep, calcularFrete, tamanhoPelaCintura, montarMensagem, linkWhatsApp, linksMapa, NOMES_PAGAMENTO,
} from './regras.js';

const PREVIA = new URLSearchParams(location.search).has('previa');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ico = (n) => `<svg class="ico"><use href="#i-${n}"/></svg>`;

// Guardado no aparelho do cliente
const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) ?? padrao; } catch { return padrao; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const K = PREVIA ? 'jm.previa.' : 'jm.';
let sacola = ler(K + 'sacola', []);          // [{id, tamanho, qtd}]
let favoritos = ler(K + 'fav', []);          // [id]
let pedidos = ler(K + 'pedidos', []);        // histórico
let cliente = ler('jm.cliente', {});         // apelido e endereço salvos

let estado = null;
let arm = null;
let efeitoAtual = '';
let slideAtual = 0;
let timerSlide = null;
let modalAtual = null; // {tipo, ...}

// ─────────────────────────────── utilidades ───────────────────────────────
const produtosAtivos = () => estado.produtos.filter((p) => p.ativo !== false);
const produto = (id) => estado.produtos.find((p) => p.id === id);
const categoria = (id) => estado.categorias.find((c) => c.id === id);
const img = (ref) => esc(urlImagem(ref) || 'img/logo-jm.png');
const itensSacola = () => sacola.map((i) => ({ ...i, produto: produto(i.id) })).filter((i) => i.produto && i.produto.ativo !== false);
const salvarSacola = () => { gravar(K + 'sacola', sacola); atualizarContadores(); };

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('visivel');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('visivel'), 2400);
}

function parcelaTexto(valor) {
  const n = estado.pagamento.cartao ? Math.max(1, Math.min(estado.pagamento.parcelasMax || 1, Math.floor(valor / 30) || 1)) : 1;
  return n > 1 ? `ou ${n}x de ${dinheiro(valor / n)} sem juros` : '';
}

function precoHtml(p, classe = 'prod-preco') {
  const pct = descontoDoProduto(p, estado);
  const final = precoFinal(p, estado);
  return `<div class="${classe}">${pct ? `<s>${dinheiro(p.preco)}</s>` : ''}<span>${dinheiro(final)}</span></div>`;
}

function cartaoProduto(p) {
  const pct = descontoDoProduto(p, estado);
  const fav = favoritos.includes(p.id);
  return `<article class="prod" data-produto="${esc(p.id)}" tabindex="0" role="button" aria-label="${esc(p.nome)}">
    <div class="prod-img">
      <img src="${img(p.imagens?.[0])}" alt="${esc(p.nome)}" loading="lazy">
      <div class="selos">${pct ? `<span class="selo selo-desc">-${pct}%</span>` : ''}${p.novo ? '<span class="selo selo-novo">Novo</span>' : ''}</div>
      <button class="prod-fav ${fav ? 'ativo' : ''}" data-fav="${esc(p.id)}" aria-label="${fav ? 'Remover dos' : 'Adicionar aos'} favoritos" aria-pressed="${fav}">${ico('coracao')}</button>
    </div>
    <div class="prod-info">
      <div class="prod-nome">${esc(p.nome)}</div>
      ${precoHtml(p)}
    </div>
  </article>`;
}

function alvoParaLink(alvo) {
  if (!alvo) return '#/';
  if (alvo === 'colecao') return '#/cat/todos';
  if (alvo.startsWith('cat:')) return '#/cat/' + alvo.slice(4);
  if (alvo.startsWith('prod:')) return '#/produto/' + alvo.slice(5);
  return alvo;
}

// ─────────────────────────────── cabeçalho e rodapé ───────────────────────────────
function renderCabecalho(rota) {
  const logo = urlImagem(estado.tema.logo) || 'img/logo-jm.png';
  const imgLogo = $('#logoTopo img');
  const trocouLogo = imgLogo.getAttribute('src') !== logo;
  if (trocouLogo) imgLogo.src = logo;
  $$('.gaveta .logo img, .rodape .logo img').forEach((i) => (i.src = logo));
  const ef = estado.tema.efeito || 'nenhum';
  if (ef !== efeitoAtual || trocouLogo) {
    efeitoAtual = ef;
    const aplicar = () => aplicarEfeito($('#logoTopo'), ef, { area: $('.topo') });
    imgLogo.complete ? aplicar() : imgLogo.addEventListener('load', aplicar, { once: true });
  }

  const aviso = estado.tema.aviso;
  $('#faixaAviso').hidden = !(aviso?.ativo && aviso.texto);
  $('#faixaAviso').textContent = aviso?.texto || '';
  $('#faixaPrevia').hidden = !PREVIA;

  const atual = rota.nome === 'cat' ? rota.id : rota.nome === 'inicio' ? 'inicio' : '';
  const itens = [{ id: 'inicio', nome: 'Início', href: '#/' }, { id: 'todos', nome: 'Coleções', href: '#/cat/todos' },
    ...estado.categorias.map((c) => ({ id: c.id, nome: c.nome, href: '#/cat/' + c.id }))];
  $('#navDesk').innerHTML = itens.map((i) => `<a href="${i.href}" class="${atual === i.id ? 'ativa' : ''}">${esc(i.id === 'jeans' ? 'Jeans' : i.nome)}</a>`).join('');
  const abas = itens.filter((i) => i.id !== 'todos');
  $('#abas').innerHTML = abas.map((i) => `<a href="${i.href}" class="${atual === i.id ? 'ativa' : ''}">${esc(i.nome)}</a>`).join('');
  $('#abas a.ativa')?.scrollIntoView({ block: 'nearest', inline: 'center' });

  $$('.nav-inferior [data-rota]').forEach((a) => a.classList.toggle('ativa', a.dataset.rota === rota.nome));
}

function atualizarContadores() {
  const n = sacola.reduce((s, i) => s + i.qtd, 0);
  $$('[data-contador="sacola"]').forEach((c) => { c.hidden = !n; c.textContent = n; });
  $$('[data-contador="fav"]').forEach((c) => { c.hidden = !favoritos.length; c.textContent = favoritos.length; });
}

// Símbolos oficiais (preenchidos) do WhatsApp e do Instagram.
const SVG_WHATS = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.31l-.34-.2-3.57.93.95-3.48-.22-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44 2.52 0 4.89.99 6.67 2.77a9.38 9.38 0 0 1 2.76 6.68c0 5.2-4.24 9.43-9.45 9.43m8.04-17.47A11.3 11.3 0 0 0 12.05.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.58 23.3l5.7-1.5a11.33 11.33 0 0 0 5.43 1.38h.01c6.26 0 11.36-5.1 11.36-11.36 0-3.03-1.18-5.89-3.33-8.03"/></svg>';
const SVG_INSTA = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.7 3.7 0 0 1-1.38-.9 3.7 3.7 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41C8.42 2.17 8.8 2.16 12 2.16M12 0C8.74 0 8.33.01 7.05.07 5.78.13 4.9.33 4.14.63c-.79.3-1.46.72-2.13 1.38A5.9 5.9 0 0 0 .63 4.14C.33 4.9.13 5.78.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.06 1.27.26 2.15.56 2.91.3.79.72 1.46 1.38 2.13a5.9 5.9 0 0 0 2.13 1.38c.76.3 1.64.5 2.91.56C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c1.27-.06 2.15-.26 2.91-.56a5.9 5.9 0 0 0 2.13-1.38 5.9 5.9 0 0 0 1.38-2.13c.3-.76.5-1.64.56-2.91.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.06-1.27-.26-2.15-.56-2.91a5.9 5.9 0 0 0-1.38-2.13A5.9 5.9 0 0 0 19.86.63C19.1.33 18.22.13 16.95.07 15.67.01 15.26 0 12 0Zm0 5.84a6.16 6.16 0 1 0 0 12.32 6.16 6.16 0 0 0 0-12.32ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.41-11.85a1.44 1.44 0 1 0 0 2.88 1.44 1.44 0 0 0 0-2.88Z"/></svg>';
const linkInsta = (l) => {
  const v = (l.instagram || '').trim();
  if (!v) return '';
  if (/^https?:/i.test(v)) return v;
  return 'https://www.instagram.com/' + v.replace(/^@/, '');
};
const nomeInsta = (l) => '@' + (l.instagram || '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
const linkFalarDono = (l) => `https://wa.me/${soDigitos(l.whatsapp)}?text=${encodeURIComponent(`Olá, ${l.nome}! Vim pelo site e queria tirar uma dúvida.`)}`;

function renderRodape() {
  const l = estado.loja;
  const m = linksMapa(l);
  $('#flutuantes').innerHTML = `
    ${linkInsta(l) ? `<a class="flutuante insta" href="${esc(linkInsta(l))}" target="_blank" rel="noopener" aria-label="Instagram ${esc(nomeInsta(l))}">${SVG_INSTA}<span class="dica-flut">${esc(nomeInsta(l))}</span></a>` : ''}
    <a class="flutuante whats" href="${esc(linkFalarDono(l))}" target="_blank" rel="noopener" aria-label="Falar com o dono da loja no WhatsApp">${SVG_WHATS}<span class="dica-flut">Fale com o dono da loja</span></a>`;
  $('#lojaFisica').innerHTML = `<div class="container"><div class="loja-box">
    <div class="loja-mapa"><iframe title="Mapa da loja" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="${esc(m.embed)}"></iframe></div>
    <div class="loja-info">
      <h2>Visite nossa loja</h2>
      <div class="loja-linha">${ico('pino')}<span>${esc(l.endereco.texto)}</span></div>
      <div class="loja-linha">${ico('relogio')}<span>${esc(l.horario)}</span></div>
      <div class="rotulo" style="margin-top:6px">Como chegar — escolha seu app</div>
      <div class="loja-botoes">
        <a class="btn btn-prata" href="${esc(m.google)}" target="_blank" rel="noopener">${ico('google')} Google Maps</a>
        <a class="btn btn-escuro" href="${esc(m.apple)}" target="_blank" rel="noopener">${ico('apple')} Apple Maps</a>
      </div>
    </div>
  </div></div>`;

  $('#rodape').innerHTML = `<div class="container">
    <div class="rodape-grade">
      <div><a href="#/" class="logo" aria-label="Início"><img src="${img(estado.tema.logo)}" alt="JM Clothing"></a><p style="max-width:320px;margin:14px 0 0">${esc(l.descricao)}</p>
        <div class="redes"><a href="${esc(linkFalarDono(l))}" target="_blank" rel="noopener" aria-label="WhatsApp">${SVG_WHATS}</a>${linkInsta(l) ? `<a href="${esc(linkInsta(l))}" target="_blank" rel="noopener" aria-label="Instagram">${SVG_INSTA}</a>` : ''}</div></div>
      <div><h4>Loja</h4><ul>${estado.categorias.map((c) => `<li><a href="#/cat/${esc(c.id)}">${esc(c.nome)}</a></li>`).join('')}</ul></div>
      <div><h4>Ajuda</h4><ul>
        ${(l.politicas || []).map((p) => `<li><button data-politica="${esc(p.id)}">${esc(p.titulo)}</button></li>`).join('')}
        <li><button data-acao="medidas">Guia de medidas</button></li><li><a href="#/pedidos">Meus pedidos</a></li><li><button data-acao="conta">Minha conta</button></li></ul></div>
      <div><h4>SAC · Atendimento</h4><ul>
        <li><a href="${esc(linkFalarDono(l))}" target="_blank" rel="noopener">WhatsApp: falar com o dono</a></li>
        ${l.sac?.telefone ? `<li><a href="tel:+55${soDigitos(l.sac.telefone)}">${esc(l.sac.telefone)}</a></li>` : ''}
        ${l.sac?.email ? `<li><a href="mailto:${esc(l.sac.email)}">${esc(l.sac.email)}</a></li>` : ''}
        ${linkInsta(l) ? `<li><a href="${esc(linkInsta(l))}" target="_blank" rel="noopener">Instagram ${esc(nomeInsta(l))}</a></li>` : ''}
        <li>${esc(l.sac?.horario || l.horario)}</li></ul></div>
    </div>
    <div class="rodape-selos">
      <div><h4>Formas de pagamento</h4><div class="pagamentos">
        ${estado.pagamento.pix ? `<span class="pag">${ico('pix')} Pix</span>` : ''}
        ${estado.pagamento.cartao ? `<span class="pag">${ico('cartao')} Cartão até ${estado.pagamento.parcelasMax}x</span>` : ''}
        ${estado.pagamento.dinheiro ? `<span class="pag">${ico('dinheiro')} Dinheiro na loja</span>` : ''}
      </div></div>
      <div><h4>Segurança</h4><div class="pagamentos"><span class="pag">${ico('escudo')} Sem cadastro e sem pagamento online</span><span class="pag">${ico('whats')} Pedido confirmado no WhatsApp</span></div></div>
    </div>
    <div class="rodape-base">
      <span>© ${l.fundacao && l.fundacao < new Date().getFullYear() ? `${l.fundacao}–` : ''}${new Date().getFullYear()} ${esc(l.nome)}. Todos os direitos reservados.</span>
      <span>${[l.razaoSocial, l.cnpj ? 'CNPJ ' + l.cnpj : '', l.endereco.texto].filter(Boolean).map(esc).join(' · ')}</span>
    </div>
    <p class="rodape-legal">Preços e condições válidos somente para compras pelo site, sujeitos à disponibilidade de estoque. Imagens meramente ilustrativas.</p>
  </div>`;
}

// ─────────────────────────────── páginas ───────────────────────────────
function lerRota() {
  const [nome = '', id = ''] = location.hash.replace(/^#\/?/, '').split('/');
  if (nome === 'cat') return { nome: 'cat', id: decodeURIComponent(id || 'todos') };
  if (nome === 'produto') return { nome: 'produto', id: decodeURIComponent(id) };
  if (['favoritos', 'pedidos', 'busca'].includes(nome)) return { nome };
  return { nome: 'inicio' };
}

function paginaInicio() {
  const b = estado.banners;
  const destaques = produtosAtivos().filter((p) => p.destaque);
  const lista = (destaques.length ? destaques : produtosAtivos()).slice(0, 8);
  const novos = produtosAtivos().filter((p) => p.novo && !lista.includes(p)).slice(0, 4);
  return `
  <section class="hero" aria-roledescription="carrossel">
    <div class="hero-trilho" id="heroTrilho">
      ${b.map((s, i) => `<div class="hero-slide" aria-hidden="${i !== 0}">
        <div class="hero-img" style="background-image:url('${img(s.imagem)}')"></div>
        <div class="container"><div class="hero-texto">
          ${s.etiqueta ? `<div class="hero-etiqueta">${esc(s.etiqueta)}</div>` : ''}
          ${s.titulo ? `<h1>${esc(s.titulo)}</h1>` : ''}
          ${s.subtitulo ? `<p>${esc(s.subtitulo)}</p>` : ''}
          <div class="hero-botoes">
            ${s.botao ? `<a class="btn btn-vermelho" href="${esc(alvoParaLink(s.alvo))}">${esc(s.botao)} ${ico('seta')}</a>` : ''}
            ${s.botao2 ? `<a class="btn btn-contorno" href="${esc(alvoParaLink(s.alvo2))}">${esc(s.botao2)}</a>` : ''}
          </div>
        </div></div>
      </div>`).join('')}
    </div>
    ${b.length > 1 ? `<div class="hero-pontos">${b.map((_, i) => `<button data-slide="${i}" class="${i === 0 ? 'ativo' : ''}" aria-label="Banner ${i + 1}"></button>`).join('')}</div>` : ''}
  </section>
  <section class="beneficios"><div class="container">
    ${estado.beneficios.map((x) => `<div class="beneficio">${ico(x.icone)}<div><b>${esc(x.titulo)}</b><small>${esc(x.texto)}</small></div></div>`).join('')}
  </div></section>
  <section class="secao"><div class="container">
    <div class="secao-topo"><h2>Categorias</h2><a class="ver-mais" href="#/cat/todos">Ver tudo ${ico('dir')}</a></div>
    <div class="grade-cat">${estado.categorias.map((c) => `<a class="cat" href="#/cat/${esc(c.id)}">
      <img src="${img(c.imagem)}" alt="" loading="lazy">
      <div class="cat-texto"><div><b>${esc(c.nome)}</b><small>${esc(c.descricao)}</small></div>${ico('seta')}</div></a>`).join('')}</div>
  </div></section>
  <section class="secao"><div class="container">
    <div class="secao-topo"><h2>Destaques da coleção</h2><a class="ver-mais" href="#/cat/todos">Ver mais ${ico('dir')}</a></div>
    <div class="trilho-prod">${lista.map(cartaoProduto).join('')}</div>
  </div></section>
  ${novos.length ? `<section class="secao"><div class="container">
    <div class="secao-topo"><h2>Lançamentos</h2><a class="ver-mais" href="#/cat/todos">Ver mais ${ico('dir')}</a></div>
    <div class="grade-prod">${novos.map(cartaoProduto).join('')}</div>
  </div></section>` : ''}`;
}

function paginaLista(titulo, sub, produtos, filtros = '') {
  return `<div class="container">
    <div class="pagina-topo"><h1>${esc(titulo)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div>
    ${filtros}
    ${produtos.length ? `<div class="grade-prod" style="margin-top:8px">${produtos.map(cartaoProduto).join('')}</div>`
      : `<div class="vazio">${ico('sacola')}<h3>Nada por aqui ainda</h3><p>Volte em breve: novidades chegando.</p></div>`}
  </div>`;
}

function paginaCategoria(id) {
  const c = categoria(id);
  const lista = produtosAtivos().filter((p) => id === 'todos' || p.categoria === id);
  const filtros = `<div class="filtros">
    <a class="chip ${id === 'todos' ? 'ativo' : ''}" href="#/cat/todos">Todos</a>
    ${estado.categorias.map((x) => `<a class="chip ${x.id === id ? 'ativo' : ''}" href="#/cat/${esc(x.id)}">${esc(x.nome)}</a>`).join('')}
  </div>`;
  return paginaLista(c ? c.nome : 'Coleção completa', c ? c.descricao : `${lista.length} peças selecionadas`, lista, filtros);
}

function paginaFavoritos() {
  const lista = favoritos.map(produto).filter((p) => p && p.ativo !== false);
  if (!lista.length) return `<div class="container"><div class="pagina-topo"><h1>Favoritos</h1></div><div class="vazio">${ico('coracao')}<h3>Nenhum favorito ainda</h3><p>Toque no coração das peças que você curtir.</p><a class="btn btn-vermelho" style="margin-top:16px" href="#/cat/todos">Explorar coleção</a></div></div>`;
  return paginaLista('Favoritos', 'As peças que você curtiu', lista);
}

function paginaPedidos() {
  if (!pedidos.length) return `<div class="container"><div class="pagina-topo"><h1>Meus pedidos</h1></div><div class="vazio">${ico('pedidos')}<h3>Você ainda não fez pedidos</h3><p>Seus pedidos enviados pelo WhatsApp aparecem aqui, neste aparelho.</p><a class="btn btn-vermelho" style="margin-top:16px" href="#/cat/todos">Começar a comprar</a></div></div>`;
  return `<div class="container" style="max-width:760px"><div class="pagina-topo"><h1>Meus pedidos</h1><p>Pedidos enviados deste aparelho</p></div><div style="margin-top:16px">
    ${pedidos.map((p, i) => `<div class="pedido-cartao">
      <div class="pedido-topo"><b>Pedido #${esc(p.codigo)}</b><span>${new Date(p.data).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span></div>
      <div style="color:var(--texto-2);font-size:14px">${p.itens.map((x) => `${x.qtd}× ${esc(x.nome)} (${esc(x.tamanho)})`).join('<br>')}</div>
      <div class="pedido-topo"><span>${esc(NOMES_PAGAMENTO[p.pagamento] || '')} · ${p.entrega === 'entrega' ? 'Entrega' : 'Retirada'}</span><b>${dinheiro(p.total)}</b></div>
      <button class="btn btn-escuro" data-reenviar="${i}">${ico('whats')} Reenviar no WhatsApp</button>
    </div>`).join('')}
  </div></div>`;
}

function render() {
  const rota = lerRota();
  renderCabecalho(rota);
  const main = $('#conteudo');
  let html;
  if (rota.nome === 'cat') html = paginaCategoria(rota.id);
  else if (rota.nome === 'favoritos') html = paginaFavoritos();
  else if (rota.nome === 'pedidos') html = paginaPedidos();
  else html = paginaInicio();
  main.innerHTML = html;
  iniciarCarrossel();
  atualizarContadores();
  if (rota.nome === 'produto') {
    main.innerHTML = paginaInicio();
    iniciarCarrossel();
    if (modalAtual?.tipo !== 'produto' || modalAtual.id !== rota.id) abrirProduto(rota.id);
  }
}

function iniciarCarrossel() {
  clearInterval(timerSlide);
  const trilho = $('#heroTrilho');
  if (!trilho) return;
  const n = trilho.children.length;
  slideAtual = Math.min(slideAtual, n - 1);
  const ir = (i) => {
    slideAtual = (i + n) % n;
    trilho.style.transform = `translateX(-${slideAtual * 100}%)`;
    $$('.hero-pontos button').forEach((b, k) => b.classList.toggle('ativo', k === slideAtual));
    [...trilho.children].forEach((s, k) => s.setAttribute('aria-hidden', k !== slideAtual));
  };
  ir(slideAtual);
  const auto = () => { clearInterval(timerSlide); if (n > 1) timerSlide = setInterval(() => ir(slideAtual + 1), 6500); };
  auto();
  $$('.hero-pontos button').forEach((b) => b.addEventListener('click', () => { ir(+b.dataset.slide); auto(); }));
  let x0 = null;
  trilho.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  trilho.addEventListener('touchend', (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 45) { ir(slideAtual + (dx < 0 ? 1 : -1)); auto(); }
    x0 = null;
  });
}

// ─────────────────────────────── gavetas e modal ───────────────────────────────
function abrirGaveta(id) {
  $$('.gaveta.aberta').forEach((g) => { if (g.id !== id) fecharGaveta(g.id, true); });
  const g = $('#' + id);
  g.classList.add('aberta');
  g.setAttribute('aria-hidden', 'false');
  $('#veu').classList.add('aberto');
  document.body.style.overflow = 'hidden';
  document.body.classList.add('modal-aberto');
  setTimeout(() => g.querySelector('[data-fechar]')?.focus({ preventScroll: true }), 50);
}
function fecharGaveta(id, trocando) {
  const g = $('#' + id);
  if (!g) return;
  g.classList.remove('aberta');
  g.setAttribute('aria-hidden', 'true');
  if (id === 'gModal') {
    if (modalAtual?.tipo === 'produto' && location.hash.startsWith('#/produto/')) history.replaceState(null, '', modalAtual.voltar || '#/');
    modalAtual = null;
  }
  if (!trocando && !$('.gaveta.aberta')) { $('#veu').classList.remove('aberto'); document.body.style.overflow = ''; document.body.classList.remove('modal-aberto'); }
}
const fecharTudo = () => $$('.gaveta.aberta').forEach((g) => fecharGaveta(g.id));

function modal(titulo, corpo, rodape, { estreito = false } = {}) {
  $('#modalTitulo').textContent = titulo;
  $('#modalCorpo').innerHTML = corpo;
  $('#modalCorpo').scrollTop = 0;
  $('#modalRodape').hidden = !rodape;
  $('#modalRodape').innerHTML = rodape || '';
  $('#gModal').classList.toggle('estreita', estreito);
  abrirGaveta('gModal');
}

function renderMenu() {
  $('#menuCorpo').innerHTML = `<nav class="menu-lista">
    <a href="#/">${ico('casa')} Início</a>
    <a href="#/cat/todos">${ico('grade')} Coleção completa</a>
    ${estado.categorias.map((c) => `<a href="#/cat/${esc(c.id)}"><img src="${img(c.imagem)}" alt="">${esc(c.nome)}</a>`).join('')}
  </nav>
  <div class="menu-sub">
    <a href="#/favoritos">Favoritos</a>
    <a href="#/pedidos">Meus pedidos</a>
    <button style="text-align:left" data-acao="medidas">Guia de medidas</button>
    <button style="text-align:left" data-acao="conta">Minha conta</button>
    ${(estado.loja.politicas || []).map((p) => `<button style="text-align:left" data-politica="${esc(p.id)}">${esc(p.titulo)}</button>`).join('')}
    <a href="${esc(linkFalarDono(estado.loja))}" target="_blank" rel="noopener">Falar com o dono no WhatsApp</a>
    ${linkInsta(estado.loja) ? `<a href="${esc(linkInsta(estado.loja))}" target="_blank" rel="noopener">Instagram ${esc(nomeInsta(estado.loja))}</a>` : ''}
  </div>`;
}

// ─────────────────────────────── produto e guia de medidas ───────────────────────────────
function guiaMedidasHtml(p, tamSel) {
  const m = estado.medidas;
  const tamanhos = Object.keys(m.linhas);
  const cin = cliente.cintura || '';
  return `<div class="guia">
    <table class="tabela-medidas">
      <thead><tr><th>Tam.</th>${m.colunas.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
      <tbody>${tamanhos.map((t) => `<tr data-linha="${t}" class="${t === tamSel ? 'sugerido' : ''}"><td>${t}</td>${m.linhas[t].map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
    <div class="regua">
      <div class="regua-topo"><span class="rotulo">Sua cintura</span><span class="regua-valor"><span id="cinturaValor">${cin || 84}</span> cm</span></div>
      <input type="range" id="cinturaRange" min="64" max="110" step="1" value="${cin || 84}" aria-label="Medida da cintura em centímetros">
      <div class="regua-escala">${[64, 70, 80, 90, 100, 110].map((v) => `<span style="left:${((v - 64) / 46) * 100}%">${v}</span>`).join('')}</div>
      <div class="regua-res" id="cinturaRes"></div>
      <p class="dica">${ico('regua').replace('class="ico"', 'class="ico" style="width:16px;height:16px;vertical-align:-3px"')} ${esc(m.dica)}</p>
      ${p ? `<button class="btn btn-escuro btn-bloco" id="usarSugerido" style="margin-top:8px">Usar tamanho sugerido</button>` : ''}
    </div>
  </div>`;
}

function ligarRegua(raiz, aoUsar) {
  const r = $('#cinturaRange', raiz);
  if (!r) return;
  const atualizar = () => {
    const cm = +r.value;
    const t = tamanhoPelaCintura(estado, cm);
    $('#cinturaValor', raiz).textContent = cm;
    $('#cinturaRes', raiz).innerHTML = `Tamanho sugerido: <b>${t}</b>`;
    $$('[data-linha]', raiz).forEach((l) => l.classList.toggle('sugerido', l.dataset.linha === t));
    const b = $('#usarSugerido', raiz);
    if (b) b.textContent = `Usar tamanho ${t}`;
    return t;
  };
  r.addEventListener('input', () => { cliente.cintura = +r.value; gravar('jm.cliente', cliente); atualizar(); });
  atualizar();
  $('#usarSugerido', raiz)?.addEventListener('click', () => aoUsar?.(tamanhoPelaCintura(estado, +r.value)));
}

function abrirProduto(id, tamanhoInicial) {
  const p = produto(id);
  if (!p || p.ativo === false) { toast('Este produto não está mais disponível.'); return; }
  if (!location.hash.startsWith('#/produto/')) {
    const voltar = location.hash || '#/';
    history.pushState(null, '', '#/produto/' + encodeURIComponent(id));
    modalAtual = { tipo: 'produto', id, voltar };
  } else modalAtual = { tipo: 'produto', id, voltar: modalAtual?.voltar || '#/' };
  const unico = p.tamanhos.length === 1;
  const sel = { tamanho: tamanhoInicial || (unico ? p.tamanhos[0] : ''), qtd: 1 };
  modalAtual.sel = sel;
  const fotos = p.imagens?.length ? p.imagens : [''];
  const temGuia = p.tamanhos.some((t) => estado.medidas.linhas[t]);
  const corpo = `<div class="produto-grade">
    <div>
      <div class="galeria"><div class="galeria-trilho" id="galeria">${fotos.map((f) => `<img src="${img(f)}" alt="${esc(p.nome)}">`).join('')}</div></div>
      ${fotos.length > 1 ? `<div class="galeria-miniaturas">${fotos.map((f, i) => `<button data-foto="${i}" class="${i ? '' : 'ativa'}"><img src="${img(f)}" alt=""></button>`).join('')}</div>` : ''}
    </div>
    <div>
      <div class="det-cat">${esc(categoria(p.categoria)?.nome || '')}</div>
      <h2 class="det-nome">${esc(p.nome)}</h2>
      <div class="det-preco">${descontoDoProduto(p, estado) ? `<s>${dinheiro(p.preco)}</s>` : ''}<strong>${dinheiro(precoFinal(p, estado))}</strong>${descontoDoProduto(p, estado) ? `<span class="selo selo-desc">-${descontoDoProduto(p, estado)}%</span>` : ''}</div>
      <div class="det-parc">${parcelaTexto(precoFinal(p, estado))}</div>
      <div class="det-bloco" id="blocoTamanho">
        <div class="det-bloco-topo"><span class="rotulo">Tamanho <b>*</b></span>${temGuia ? `<button class="link-guia" id="abrirGuia">${ico('regua')} Guia de medidas</button>` : ''}</div>
        <div class="tamanhos">${p.tamanhos.map((t) => `<button class="tam ${t === sel.tamanho ? 'ativo' : ''}" data-tam="${esc(t)}" aria-pressed="${t === sel.tamanho}">${esc(t)}</button>`).join('')}</div>
        <div class="msg-erro" id="erroTamanho" hidden>Escolha o tamanho para continuar.</div>
        ${temGuia ? `<div id="guiaBox" hidden style="margin-top:16px">${guiaMedidasHtml(p, sel.tamanho)}</div>` : ''}
      </div>
      <div class="det-bloco"><span class="rotulo">Quantidade</span>
        <div style="margin-top:10px" class="qtd"><button data-q="-1" aria-label="Diminuir">−</button><span id="qtdValor">1</span><button data-q="1" aria-label="Aumentar">+</button></div>
      </div>
      <div class="det-bloco"><p class="det-desc">${esc(p.descricao)}</p></div>
      <div class="det-acoes">
        <button class="btn btn-escuro" id="addSacola">${ico('sacola')} Adicionar à sacola</button>
        <button class="btn btn-vermelho" id="comprarJa">Comprar ${ico('seta')}</button>
      </div>
    </div>
  </div>`;
  modal(p.nome, corpo);
  const raiz = $('#modalCorpo');
  const marcarTam = (t) => {
    sel.tamanho = t;
    $$('.tam', raiz).forEach((b) => { b.classList.toggle('ativo', b.dataset.tam === t); b.setAttribute('aria-pressed', b.dataset.tam === t); });
    $('#erroTamanho', raiz).hidden = true;
    $('#blocoTamanho', raiz).classList.remove('grupo-erro');
  };
  $$('.tam', raiz).forEach((b) => b.addEventListener('click', () => marcarTam(b.dataset.tam)));
  $('#abrirGuia', raiz)?.addEventListener('click', () => { const g = $('#guiaBox', raiz); g.hidden = !g.hidden; });
  ligarRegua(raiz, (t) => { if (p.tamanhos.includes(t)) { marcarTam(t); $('#guiaBox', raiz).hidden = true; toast(`Tamanho ${t} selecionado`); } });
  $$('[data-q]', raiz).forEach((b) => b.addEventListener('click', () => { sel.qtd = Math.max(1, Math.min(20, sel.qtd + +b.dataset.q)); $('#qtdValor', raiz).textContent = sel.qtd; }));
  $$('[data-foto]', raiz).forEach((b) => b.addEventListener('click', () => {
    const g = $('#galeria', raiz);
    g.scrollTo({ left: g.clientWidth * +b.dataset.foto, behavior: 'smooth' });
    $$('[data-foto]', raiz).forEach((x) => x.classList.toggle('ativa', x === b));
  }));
  const adicionar = () => {
    if (!sel.tamanho) {
      $('#erroTamanho', raiz).hidden = false;
      $('#blocoTamanho', raiz).classList.add('grupo-erro');
      $('#blocoTamanho', raiz).scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    const ex = sacola.find((i) => i.id === p.id && i.tamanho === sel.tamanho);
    if (ex) ex.qtd = Math.min(20, ex.qtd + sel.qtd); else sacola.push({ id: p.id, tamanho: sel.tamanho, qtd: sel.qtd });
    salvarSacola();
    return true;
  };
  $('#addSacola', raiz).addEventListener('click', () => { if (adicionar()) { toast('Adicionado à sacola ✓'); fecharGaveta('gModal'); } });
  $('#comprarJa', raiz).addEventListener('click', () => { if (adicionar()) abrirCheckout(); });
}

function abrirGuiaAvulso() {
  modalAtual = { tipo: 'medidas' };
  modal('Guia de medidas', `<p class="det-desc" style="margin-top:0">Arraste a régua até a medida da sua cintura e veja o tamanho ideal. Medidas da peça em centímetros.</p>${guiaMedidasHtml(null, '')}`, '', { estreito: true });
  ligarRegua($('#modalCorpo'));
}

// ─────────────────────────────── sacola ───────────────────────────────
function renderSacola() {
  const itens = itensSacola();
  const corpo = $('#sacolaCorpo');
  if (!itens.length) {
    corpo.innerHTML = `<div class="vazio">${ico('sacola')}<h3>Sua sacola está vazia</h3><p>Escolha suas peças favoritas e finalize pelo WhatsApp.</p></div>`;
    $('#sacolaRodape').innerHTML = `<a class="btn btn-vermelho btn-bloco" href="#/cat/todos" data-fechar>Explorar coleção</a>`;
    return;
  }
  corpo.innerHTML = itens.map((i) => {
    const idx = sacola.indexOf(sacola.find((s) => s.id === i.id && s.tamanho === i.tamanho));
    return `<div class="item-sacola">
      <img src="${img(i.produto.imagens?.[0])}" alt="">
      <div>
        <h4>${esc(i.produto.nome)}</h4>
        ${precoHtml(i.produto, 'prod-preco')}
        <div class="item-linha">
          <select class="entrada" data-tam-item="${idx}" aria-label="Tamanho">${i.produto.tamanhos.map((t) => `<option ${t === i.tamanho ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
          <div class="qtd"><button data-qi="${idx}" data-d="-1" aria-label="Diminuir">−</button><span>${i.qtd}</span><button data-qi="${idx}" data-d="1" aria-label="Aumentar">+</button></div>
          <button class="remover" data-rem="${idx}">Remover</button>
        </div>
      </div>
    </div>`;
  }).join('');
  const t = calcularTotais(estado, itens);
  const falta = estado.frete.gratisAcima > 0 ? estado.frete.gratisAcima - t.subtotal : 0;
  $('#sacolaRodape').innerHTML = `<div class="resumo">
      <div><span>Subtotal</span><span>${dinheiro(t.bruto)}</span></div>
      ${t.descontoProdutos > 0.004 ? `<div class="verde"><span>Descontos</span><span>-${dinheiro(t.descontoProdutos)}</span></div>` : ''}
      <div class="total"><span>Total</span><span>${dinheiro(t.subtotal)}</span></div>
    </div>
    ${falta > 0 ? `<div class="dica" style="text-align:center">Faltam <b style="color:#fff">${dinheiro(falta)}</b> para frete grátis em Palmas</div>` : estado.frete.gratisAcima > 0 ? `<div class="dica" style="text-align:center;color:#5CD18C">Você ganhou frete grátis em Palmas 🎉</div>` : ''}
    <button class="btn btn-vermelho btn-bloco" id="irCheckout">Comprar · ${dinheiro(t.subtotal)}</button>`;
  $('#irCheckout').addEventListener('click', abrirCheckout);
}

function mexerSacola(e) {
  const q = e.target.closest('[data-qi]');
  const r = e.target.closest('[data-rem]');
  if (q) { const it = sacola[+q.dataset.qi]; it.qtd = Math.max(1, Math.min(20, it.qtd + +q.dataset.d)); }
  else if (r) sacola.splice(+r.dataset.rem, 1);
  else return;
  salvarSacola();
  renderSacola();
}
function trocarTamanhoItem(i, t) {
  const it = sacola[i];
  const igual = sacola.find((s, k) => k !== i && s.id === it.id && s.tamanho === t);
  if (igual) { igual.qtd += it.qtd; sacola.splice(i, 1); } else it.tamanho = t;
  salvarSacola();
}

// ─────────────────────────────── finalizar pedido ───────────────────────────────
let pedido = null; // dados do formulário de finalização

function novoPedido() {
  const e = cliente.endereco || {};
  return {
    apelido: cliente.apelido || '',
    entrega: '',
    endereco: { cep: e.cep || '', rua: e.rua || '', numero: e.numero || '', bairro: e.bairro || '', cidade: e.cidade || '', uf: e.uf || '', referencia: e.referencia || '' },
    enderecoOk: !!(e.cep && e.rua),
    frete: null,
    pagamento: '',
    parcelas: 1,
    cupom: '',
    cupomAplicado: '',
  };
}

function abrirCheckout() {
  if (!itensSacola().length) { toast('Sua sacola está vazia.'); return; }
  if (!pedido) pedido = novoPedido();
  if (!estado.frete.retirada && !pedido.entrega) pedido.entrega = 'entrega';
  if (pedido.enderecoOk && pedido.endereco.cidade) pedido.frete = calcularFrete(estado, pedido.endereco);
  fecharGaveta('gSacola', true);
  modalAtual = { tipo: 'checkout' };
  const pg = estado.pagamento;
  const corpo = `<form id="formPedido" novalidate>
    <div class="passo" id="pItens">
      <h4 class="passo-titulo"><span class="passo-num">1</span> Peças e tamanhos</h4>
      <div id="ckItens"></div>
    </div>
    <div class="passo" id="pNome">
      <h4 class="passo-titulo"><span class="passo-num">2</span> Seu nome</h4>
      <label class="campo"><span>Nome ou apelido <b>*</b></span>
        <input class="entrada" id="ckApelido" autocomplete="nickname" maxlength="40" placeholder="Como devemos te chamar?" value="${esc(pedido.apelido)}"></label>
    </div>
    <div class="passo" id="pEntrega">
      <h4 class="passo-titulo"><span class="passo-num">3</span> Entrega</h4>
      <div class="opcoes ${estado.frete.retirada ? 'duas' : ''}" id="grupoEntrega">
        <label class="opcao"><input type="radio" name="entrega" value="entrega" ${pedido.entrega === 'entrega' ? 'checked' : ''}>${ico('caminhao')}<div><b>Receber em casa</b><small>Entrega em Palmas</small></div></label>
        ${estado.frete.retirada ? `<label class="opcao"><input type="radio" name="entrega" value="retirada" ${pedido.entrega === 'retirada' ? 'checked' : ''}>${ico('loja')}<div><b>Retirar na loja</b><small>Sem frete</small></div></label>` : ''}
      </div>
      <div id="blocoEndereco" style="margin-top:16px" ${pedido.entrega === 'entrega' ? '' : 'hidden'}>
        <label class="campo"><span>CEP <b>*</b></span>
          <div class="cep-linha"><input class="entrada" id="ckCep" inputmode="numeric" autocomplete="postal-code" placeholder="00000-000" maxlength="9" value="${esc(pedido.endereco.cep)}">
          <button type="button" class="btn btn-prata" id="ckBuscarCep">Buscar</button></div></label>
        <div id="ckCepMsg"></div>
        <div class="grade-2" id="ckEnderecoCampos" style="margin-top:14px" ${pedido.enderecoOk ? '' : 'hidden'}>
          <label class="campo inteiro"><span>Rua / quadra / alameda <b>*</b></span><input class="entrada" id="ckRua" autocomplete="address-line1" value="${esc(pedido.endereco.rua)}" placeholder="Ex.: 307 Norte, Alameda 9"></label>
          <label class="campo"><span>Número / lote <b>*</b></span><input class="entrada" id="ckNumero" autocomplete="address-line2" value="${esc(pedido.endereco.numero)}" placeholder="Ex.: Lote 8"></label>
          <label class="campo"><span>Bairro <b>*</b></span><input class="entrada" id="ckBairro" value="${esc(pedido.endereco.bairro)}"></label>
          <label class="campo"><span>Cidade <b>*</b></span><input class="entrada" id="ckCidade" autocomplete="address-level2" value="${esc(pedido.endereco.cidade)}"></label>
          <label class="campo"><span>UF</span><input class="entrada" id="ckUf" maxlength="2" value="${esc(pedido.endereco.uf)}"></label>
          <label class="campo inteiro"><span>Complemento / ponto de referência</span><input class="entrada" id="ckRef" maxlength="140" value="${esc(pedido.endereco.referencia)}" placeholder="Ex.: casa de portão preto, ao lado da padaria"></label>
          <p class="dica inteiro" style="margin:0">${ico('editar').replace('class="ico"', 'class="ico" style="width:15px;height:15px;vertical-align:-2px"')} Confira o endereço: se algo estiver errado, é só corrigir aqui.</p>
        </div>
        <div id="ckFrete"></div>
      </div>
      <div id="blocoRetirada" style="margin-top:14px" ${pedido.entrega === 'retirada' ? '' : 'hidden'}>
        <div class="frete-caixa"><span>${ico('pino')} ${esc(estado.loja.endereco.texto)}</span><b>Grátis</b></div>
      </div>
    </div>
    <div class="passo" id="pPagamento">
      <h4 class="passo-titulo"><span class="passo-num">4</span> Pagamento</h4>
      <div class="opcoes tres" id="grupoPagamento">
        ${pg.pix ? `<label class="opcao"><input type="radio" name="pagamento" value="pix" ${pedido.pagamento === 'pix' ? 'checked' : ''}>${ico('pix')}<div><b>Pix</b><small>Chave enviada no WhatsApp</small></div></label>` : ''}
        ${pg.cartao ? `<label class="opcao"><input type="radio" name="pagamento" value="cartao" ${pedido.pagamento === 'cartao' ? 'checked' : ''}>${ico('cartao')}<div><b>Cartão</b><small>Até ${pg.parcelasMax}x</small></div></label>` : ''}
        ${pg.dinheiro ? `<label class="opcao" id="opDinheiro"><input type="radio" name="pagamento" value="dinheiro" ${pedido.pagamento === 'dinheiro' ? 'checked' : ''}>${ico('dinheiro')}<div><b>Dinheiro</b><small>Só na retirada</small></div></label>` : ''}
      </div>
      <div id="blocoParcelas" style="margin-top:12px" hidden>
        <label class="campo"><span>Parcelas</span><select class="entrada" id="ckParcelas"></select></label>
      </div>
    </div>
    <div class="passo" id="pCupom" style="border-bottom:0">
      <h4 class="passo-titulo"><span class="passo-num">5</span> Resumo</h4>
      ${(estado.descontos.cupons || []).some((c) => c.ativo) ? `<label class="campo"><span>Cupom de desconto</span>
        <div class="cupom-linha"><input class="entrada" id="ckCupom" placeholder="Digite seu cupom" value="${esc(pedido.cupomAplicado)}"><button type="button" class="btn btn-escuro" id="ckAplicarCupom">Aplicar</button></div></label>
        <div id="ckCupomMsg" class="dica"></div>` : ''}
      <div class="resumo" id="ckResumo" style="margin-top:14px"></div>
    </div>
  </form>`;
  const rodape = `<div class="pendencias" id="ckPendencias" hidden></div>
    <button class="btn btn-whats btn-bloco" id="ckFinalizar" type="button">${ico('whats')} Finalizar no WhatsApp</button>`;
  modal('Finalizar pedido', corpo, rodape, { estreito: true });
  ligarCheckout();
  atualizarCheckout();
}

function ligarCheckout() {
  const raiz = $('#modalCorpo');
  const v = (id) => $('#' + id, raiz)?.value.trim() ?? '';
  raiz.addEventListener('input', (e) => {
    if (e.target.tagName === 'SELECT' || e.target.type === 'radio') return;
    const id = e.target.id;
    if (id === 'ckApelido') { pedido.apelido = e.target.value; cliente.apelido = e.target.value.trim(); gravar('jm.cliente', cliente); }
    if (id === 'ckCep') {
      e.target.value = formatarCep(e.target.value);
      pedido.endereco.cep = e.target.value;
      if (soDigitos(e.target.value).length === 8 && pedido._ultimoCep !== soDigitos(e.target.value)) consultarCep();
    }
    const mapa = { ckRua: 'rua', ckNumero: 'numero', ckBairro: 'bairro', ckCidade: 'cidade', ckUf: 'uf', ckRef: 'referencia' };
    if (mapa[id]) {
      pedido.endereco[mapa[id]] = e.target.value;
      if (['ckBairro', 'ckCidade', 'ckRua'].includes(id) && pedido.endereco.cidade) pedido.frete = calcularFrete(estado, pedido.endereco);
      salvarEndereco();
    }
    e.target.classList.remove('erro');
    e.target.closest('.passo')?.classList.remove('grupo-erro');
    atualizarCheckout();
  });
  raiz.addEventListener('change', (e) => {
    if (e.target.name === 'entrega') {
      pedido.entrega = e.target.value;
      $('#blocoEndereco', raiz).hidden = pedido.entrega !== 'entrega';
      $('#blocoRetirada', raiz).hidden = pedido.entrega !== 'retirada';
      if (pedido.entrega === 'entrega' && pedido.pagamento === 'dinheiro') { pedido.pagamento = ''; $$('[name=pagamento]', raiz).forEach((r) => (r.checked = false)); }
      if (pedido.entrega === 'entrega' && !pedido.enderecoOk) setTimeout(() => $('#ckCep', raiz)?.focus(), 50);
    }
    if (e.target.name === 'pagamento') pedido.pagamento = e.target.value;
    if (e.target.id === 'ckParcelas') pedido.parcelas = +e.target.value;
    if (e.target.dataset.ckTam != null) { trocarTamanhoItem(+e.target.dataset.ckTam, e.target.value); }
    e.target.closest('.passo')?.classList.remove('grupo-erro');
    atualizarCheckout();
  });
  raiz.addEventListener('click', (e) => {
    const q = e.target.closest('[data-ckq]');
    if (q) {
      const it = sacola[+q.dataset.ckq];
      it.qtd += +q.dataset.d;
      if (it.qtd < 1) sacola.splice(+q.dataset.ckq, 1);
      salvarSacola();
      if (!itensSacola().length) { fecharGaveta('gModal'); toast('Sua sacola ficou vazia.'); return; }
      atualizarCheckout();
    }
  });
  $('#ckBuscarCep', raiz)?.addEventListener('click', consultarCep);
  $('#ckCep', raiz)?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); consultarCep(); } });
  $('#ckAplicarCupom', raiz)?.addEventListener('click', () => {
    const c = cupomValido(estado, v('ckCupom'));
    pedido.cupomAplicado = c ? c.codigo : '';
    $('#ckCupomMsg', raiz).innerHTML = v('ckCupom') ? (c ? `<span style="color:#5CD18C">Cupom ${esc(c.codigo)} aplicado: -${c.pct}%</span>` : '<span class="msg-erro">Cupom inválido ou expirado.</span>') : '';
    atualizarCheckout();
  });
  $('#ckFinalizar').addEventListener('click', finalizar);
}

function salvarEndereco() {
  cliente.endereco = { ...pedido.endereco };
  gravar('jm.cliente', cliente);
}

async function consultarCep() {
  const raiz = $('#modalCorpo');
  const cep = $('#ckCep', raiz).value;
  const msg = $('#ckCepMsg', raiz);
  const btn = $('#ckBuscarCep', raiz);
  pedido._ultimoCep = soDigitos(cep);
  btn.disabled = true;
  btn.textContent = '...';
  msg.innerHTML = '';
  try {
    const end = await buscarCep(cep);
    if (soDigitos($('#ckCep', raiz)?.value) !== soDigitos(end.cep)) return;
    const mesmoCep = soDigitos(pedido.endereco.cep) === soDigitos(end.cep) && pedido.enderecoOk;
    Object.assign(pedido.endereco, { cep: end.cep, rua: end.rua || pedido.endereco.rua, bairro: end.bairro, cidade: end.cidade, uf: end.uf });
    if (!mesmoCep) { pedido.endereco.numero = pedido.endereco.numero || ''; }
    pedido.enderecoOk = true;
    pedido.frete = calcularFrete(estado, pedido.endereco);
    for (const [id, k] of Object.entries({ ckRua: 'rua', ckBairro: 'bairro', ckCidade: 'cidade', ckUf: 'uf' })) $('#' + id, raiz).value = pedido.endereco[k];
    $('#ckEnderecoCampos', raiz).hidden = false;
    msg.innerHTML = `<p class="dica" style="color:#5CD18C">✓ Endereço encontrado. Confira e complete com o número/lote.</p>`;
    salvarEndereco();
    setTimeout(() => (end.rua ? $('#ckNumero', raiz) : $('#ckRua', raiz)).focus(), 60);
  } catch (err) {
    msg.innerHTML = `<p class="msg-erro" style="margin:8px 0 0">${esc(err.message)}</p>`;
    if (soDigitos(cep).length === 8) {
      pedido.enderecoOk = true;
      pedido.endereco.cidade = pedido.endereco.cidade || 'Palmas';
      pedido.endereco.uf = pedido.endereco.uf || 'TO';
      $('#ckCidade', raiz).value = pedido.endereco.cidade;
      $('#ckUf', raiz).value = pedido.endereco.uf;
      pedido.frete = calcularFrete(estado, pedido.endereco);
      $('#ckEnderecoCampos', raiz).hidden = false;
    }
  } finally {
    btn.disabled = false;
    btn.textContent = 'Buscar';
    atualizarCheckout();
  }
}

function pendenciasPedido() {
  const p = [];
  const itens = itensSacola();
  if (!itens.length) p.push(['pItens', 'adicione peças à sacola']);
  if (itens.some((i) => !i.tamanho)) p.push(['pItens', 'escolha o tamanho de todas as peças']);
  if (pedido.apelido.trim().length < 2) p.push(['pNome', 'informe seu nome ou apelido']);
  if (!pedido.entrega) p.push(['pEntrega', 'escolha entrega ou retirada']);
  if (pedido.entrega === 'entrega') {
    const e = pedido.endereco;
    if (soDigitos(e.cep).length !== 8) p.push(['pEntrega', 'informe o CEP']);
    else if (!e.rua.trim() || !e.numero.trim() || !e.bairro.trim() || !e.cidade.trim()) p.push(['pEntrega', 'complete o endereço (rua, número/lote, bairro e cidade)']);
    if (pedido.frete?.bloqueado) p.push(['pEntrega', pedido.frete.texto]);
  }
  if (!pedido.pagamento) p.push(['pPagamento', 'escolha a forma de pagamento']);
  if (pedido.pagamento === 'dinheiro' && pedido.entrega !== 'retirada') p.push(['pPagamento', 'dinheiro é aceito só na retirada na loja']);
  return p;
}

function totaisPedido() {
  return calcularTotais(estado, itensSacola(), { cupom: pedido.cupomAplicado, frete: pedido.entrega === 'entrega' ? pedido.frete : null });
}

function atualizarCheckout() {
  const raiz = $('#modalCorpo');
  if (modalAtual?.tipo !== 'checkout' || !raiz) return;
  const itens = itensSacola();
  $('#ckItens', raiz).innerHTML = itens.map((i) => {
    const idx = sacola.indexOf(sacola.find((s) => s.id === i.id && s.tamanho === i.tamanho));
    return `<div class="item-sacola" style="grid-template-columns:62px 1fr;padding:10px 0">
      <img src="${img(i.produto.imagens?.[0])}" alt="" style="width:62px;height:70px">
      <div><h4>${esc(i.produto.nome)}</h4>
        <div class="item-linha" style="margin-top:4px">
          <select class="entrada" data-ck-tam="${idx}" aria-label="Tamanho de ${esc(i.produto.nome)}">${i.produto.tamanhos.map((t) => `<option ${t === i.tamanho ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
          <div class="qtd"><button type="button" data-ckq="${idx}" data-d="-1" aria-label="Diminuir">−</button><span>${i.qtd}</span><button type="button" data-ckq="${idx}" data-d="1" aria-label="Aumentar">+</button></div>
          <b>${dinheiro(precoFinal(i.produto, estado) * i.qtd)}</b>
        </div></div></div>`;
  }).join('') + `<button type="button" class="link-guia" data-acao="medidas-ck" style="margin-top:10px">${ico('regua')} Dúvida no tamanho? Veja o guia de medidas</button>`;

  // dinheiro só na retirada
  const opD = $('#opDinheiro input', raiz);
  if (opD) { opD.disabled = pedido.entrega === 'entrega'; }
  // parcelas
  const t = totaisPedido();
  const bp = $('#blocoParcelas', raiz);
  bp.hidden = pedido.pagamento !== 'cartao';
  if (pedido.pagamento === 'cartao') {
    const max = Math.max(1, estado.pagamento.parcelasMax || 1);
    pedido.parcelas = Math.min(pedido.parcelas, max);
    $('#ckParcelas', raiz).innerHTML = Array.from({ length: max }, (_, k) => k + 1).map((n) => `<option value="${n}" ${n === pedido.parcelas ? 'selected' : ''}>${n}x de ${dinheiro(t.total / n)}${n === 1 ? ' (à vista)' : ' sem juros'}</option>`).join('');
  }
  // frete
  const fr = $('#ckFrete', raiz);
  if (pedido.entrega === 'entrega' && pedido.frete) {
    const f = pedido.frete;
    if (f.bloqueado) fr.innerHTML = `<div class="frete-caixa erro"><span>${esc(f.texto)}</span></div>`;
    else if (f.aCombinar) fr.innerHTML = `<div class="frete-caixa alerta"><span>${ico('caminhao')} ${esc(f.nome)}</span><b>A combinar</b></div>`;
    else fr.innerHTML = `<div class="frete-caixa"><span>${ico('caminhao')} Frete para <b>${esc(f.nome)}</b></span><b>${t.freteGratis ? 'GRÁTIS' : dinheiro(f.valor)}</b></div>`;
  } else fr.innerHTML = '';

  // etapas concluídas
  const pend = pendenciasPedido();
  const passos = { pItens: 1, pNome: 1, pEntrega: 1, pPagamento: 1 };
  pend.forEach(([s]) => delete passos[s]);
  ['pItens', 'pNome', 'pEntrega', 'pPagamento'].forEach((s) => $('#' + s, raiz).classList.toggle('ok', !!passos[s]));

  // resumo
  const linhas = [`<div><span>Subtotal</span><span>${dinheiro(t.bruto)}</span></div>`];
  if (t.descontoProdutos > 0.004) linhas.push(`<div class="verde"><span>Descontos${estado.descontos.geral?.ativo ? ` · ${esc(estado.descontos.geral.nome)}` : ''}</span><span>-${dinheiro(t.descontoProdutos)}</span></div>`);
  if (t.descontoCupom > 0) linhas.push(`<div class="verde"><span>Cupom ${esc(t.cupom.codigo)}</span><span>-${dinheiro(t.descontoCupom)}</span></div>`);
  if (pedido.entrega === 'retirada') linhas.push(`<div><span>Retirada na loja</span><span>Grátis</span></div>`);
  else if (pedido.entrega === 'entrega') linhas.push(`<div><span>Frete</span><span>${!pedido.frete ? 'informe o CEP' : pedido.frete.aCombinar ? 'a combinar' : t.freteGratis ? 'Grátis' : dinheiro(t.frete)}</span></div>`);
  linhas.push(`<div class="total"><span>Total</span><span>${dinheiro(t.total)}</span></div>`);
  $('#ckResumo', raiz).innerHTML = linhas.join('');
  $('#ckFinalizar').innerHTML = `${ico('whats')} Finalizar no WhatsApp · ${dinheiro(t.total)}`;
  $('#ckPendencias').hidden = true;
}

function finalizar() {
  const raiz = $('#modalCorpo');
  const pend = pendenciasPedido();
  $$('.passo', raiz).forEach((s) => s.classList.remove('grupo-erro'));
  if (pend.length) {
    pend.forEach(([s]) => $('#' + s, raiz).classList.add('grupo-erro'));
    const el = $('#ckPendencias');
    el.hidden = false;
    el.textContent = 'Falta: ' + [...new Set(pend.map((x) => x[1]))].join(' · ');
    $('#' + pend[0][0], raiz).scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (pend[0][0] === 'pNome') setTimeout(() => $('#ckApelido', raiz).focus({ preventScroll: true }), 300);
    return;
  }
  const itens = itensSacola();
  const dados = {
    itens, apelido: pedido.apelido.trim(), entrega: pedido.entrega, endereco: pedido.endereco,
    frete: pedido.frete, pagamento: pedido.pagamento, parcelas: pedido.parcelas, cupom: pedido.cupomAplicado, cintura: cliente.cintura,
  };
  const texto = montarMensagem(estado, dados);
  const link = linkWhatsApp(estado.loja.whatsapp, texto);
  window.open(link, '_blank', 'noopener');
  const t = totaisPedido();
  const codigo = Date.now().toString(36).slice(-5).toUpperCase();
  pedidos.unshift({
    codigo, data: Date.now(), total: t.total, pagamento: pedido.pagamento, entrega: pedido.entrega, texto,
    itens: itens.map((i) => ({ nome: i.produto.nome, tamanho: i.tamanho, qtd: i.qtd })),
  });
  pedidos = pedidos.slice(0, 30);
  gravar(K + 'pedidos', pedidos);
  sacola = [];
  salvarSacola();
  pedido = null;
  modalAtual = { tipo: 'sucesso' };
  modal('Pedido enviado', `<div class="vazio" style="padding:30px 10px">
      <div style="width:72px;height:72px;border-radius:50%;background:#1FA855;display:grid;place-items:center;margin:0 auto 18px">${ico('whats').replace('class="ico"', 'class="ico" style="width:38px;height:38px;color:#fff"')}</div>
      <h3>Quase lá, ${esc(dados.apelido)}!</h3>
      <p>Abrimos o WhatsApp da ${esc(estado.loja.nome)} com seu pedido pronto. É só tocar em <b>enviar</b> para combinar o pagamento.</p>
    </div>`,
  `<a class="btn btn-whats btn-bloco" href="${esc(link)}" target="_blank" rel="noopener">${ico('whats')} Abrir WhatsApp de novo</a>
   <button class="btn btn-escuro btn-bloco" data-fechar>Continuar comprando</button>`, { estreito: true });
}

// ─────────────────────────────── busca e conta ───────────────────────────────
function abrirBusca() {
  modalAtual = { tipo: 'busca' };
  modal('Buscar', `<div class="busca-caixa">${ico('busca')}<input class="entrada" id="buscaTermo" type="search" placeholder="Camiseta, jeans, boné..." autocomplete="off"></div>
    <div id="buscaRes" style="margin-top:18px"></div>`, '', {});
  const inp = $('#buscaTermo');
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const buscar = () => {
    const q = norm(inp.value.trim());
    const lista = q ? produtosAtivos().filter((p) => norm(`${p.nome} ${p.descricao} ${categoria(p.categoria)?.nome || ''}`).includes(q)) : produtosAtivos().filter((p) => p.destaque);
    $('#buscaRes').innerHTML = (q ? `<p class="dica">${lista.length} resultado(s)</p>` : '<p class="rotulo">Mais procurados</p>')
      + (lista.length ? `<div class="grade-prod" style="margin-top:10px">${lista.map(cartaoProduto).join('')}</div>` : `<div class="vazio">${ico('busca')}<h3>Nada encontrado</h3><p>Tente outra palavra.</p></div>`);
  };
  inp.addEventListener('input', buscar);
  buscar();
  setTimeout(() => inp.focus(), 120);
}

function abrirConta() {
  modalAtual = { tipo: 'conta' };
  const e = cliente.endereco || {};
  modal('Minha conta', `<p class="det-desc" style="margin-top:0">Seus dados ficam salvos só neste aparelho e preenchem o pedido automaticamente.</p>
    <div class="grade-2">
      <label class="campo inteiro"><span>Nome ou apelido</span><input class="entrada" id="ctApelido" value="${esc(cliente.apelido || '')}" maxlength="40"></label>
      <div class="inteiro frete-caixa alerta" style="margin:0"><span>${e.rua ? `${ico('pino')} ${esc(e.rua)}${e.numero ? ', ' + esc(e.numero) : ''} · ${esc(e.bairro || '')} · CEP ${esc(e.cep || '')}` : 'Nenhum endereço salvo ainda. Ele é salvo quando você faz um pedido.'}</span></div>
      ${cliente.cintura ? `<div class="inteiro dica">Cintura salva: ${cliente.cintura} cm (tamanho ${tamanhoPelaCintura(estado, cliente.cintura)})</div>` : ''}
    </div>
    <div class="menu-sub"><a href="#/pedidos" data-fechar>Meus pedidos (${pedidos.length})</a><a href="#/favoritos" data-fechar>Favoritos (${favoritos.length})</a></div>`,
  `<button class="btn btn-vermelho btn-bloco" id="ctSalvar">Salvar</button>${cliente.apelido || e.rua ? '<button class="btn btn-escuro btn-bloco" id="ctLimpar">Apagar meus dados deste aparelho</button>' : ''}`, { estreito: true });
  $('#ctSalvar').addEventListener('click', () => { cliente.apelido = $('#ctApelido').value.trim(); gravar('jm.cliente', cliente); if (pedido) pedido.apelido = cliente.apelido; toast('Dados salvos ✓'); fecharGaveta('gModal'); });
  $('#ctLimpar')?.addEventListener('click', () => { cliente = {}; pedido = null; gravar('jm.cliente', cliente); toast('Dados apagados'); fecharGaveta('gModal'); });
}

// ─────────────────────────────── eventos globais ───────────────────────────────
document.addEventListener('click', (e) => {
  const fav = e.target.closest('[data-fav]');
  if (fav) {
    e.preventDefault(); e.stopPropagation();
    const id = fav.dataset.fav;
    const tinha = favoritos.includes(id);
    favoritos = tinha ? favoritos.filter((x) => x !== id) : [...favoritos, id];
    gravar(K + 'fav', favoritos);
    $$(`[data-fav="${CSS.escape(id)}"]`).forEach((b) => { b.classList.toggle('ativo', !tinha); b.setAttribute('aria-pressed', !tinha); });
    atualizarContadores();
    toast(tinha ? 'Removido dos favoritos' : 'Salvo nos favoritos ♥');
    if (lerRota().nome === 'favoritos') render();
    return;
  }
  const card = e.target.closest('[data-produto]');
  if (card) { abrirProduto(card.dataset.produto); return; }
  const reenviar = e.target.closest('[data-reenviar]');
  if (reenviar) { const p = pedidos[+reenviar.dataset.reenviar]; window.open(linkWhatsApp(estado.loja.whatsapp, p.texto), '_blank', 'noopener'); return; }
  const acao = e.target.closest('[data-acao]')?.dataset.acao;
  if (acao === 'sacola') { renderSacola(); abrirGaveta('gSacola'); return; }
  if (acao === 'busca') { abrirBusca(); return; }
  if (acao === 'medidas') { fecharGaveta('gMenu', true); abrirGuiaAvulso(); return; }
  if (acao === 'medidas-ck') {
    const box = $('#ckGuia');
    if (box) { box.remove(); return; }
    e.target.closest('button').insertAdjacentHTML('afterend', `<div id="ckGuia" style="margin-top:12px">${guiaMedidasHtml(null, '')}</div>`);
    ligarRegua($('#ckGuia'));
    return;
  }
  if (acao === 'conta') { fecharGaveta('gMenu', true); abrirConta(); return; }
  const pol = e.target.closest('[data-politica]');
  if (pol) {
    const p = (estado.loja.politicas || []).find((x) => x.id === pol.dataset.politica);
    if (p) {
      fecharGaveta('gMenu', true);
      modalAtual = { tipo: 'politica' };
      modal(p.titulo, `<p class="texto-politica">${esc(p.texto)}</p>`, `<a class="btn btn-whats btn-bloco" href="${esc(linkFalarDono(estado.loja))}" target="_blank" rel="noopener">${ico('whats')} Tirar dúvida no WhatsApp</a>`, { estreito: true });
    }
    return;
  }
  if (acao === 'categorias') { renderMenu(); abrirGaveta('gMenu'); return; }
  if (e.target.closest('[data-fechar]')) { const g = e.target.closest('.gaveta'); if (g) fecharGaveta(g.id); }
  if (e.target.closest('#gMenu a')) fecharGaveta('gMenu');
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') fecharTudo();
  if (e.key === 'Enter' && e.target.matches?.('.prod')) abrirProduto(e.target.dataset.produto);
});
$('#veu').addEventListener('click', fecharTudo);
$('#abrirMenu').addEventListener('click', () => { renderMenu(); abrirGaveta('gMenu'); });
$('#sacolaCorpo').addEventListener('click', mexerSacola);
$('#sacolaCorpo').addEventListener('change', (e) => { if (e.target.dataset.tamItem != null) { trocarTamanhoItem(+e.target.dataset.tamItem, e.target.value); renderSacola(); } });
window.addEventListener('hashchange', () => {
  const r = lerRota();
  if (r.nome === 'produto') { if (modalAtual?.tipo !== 'produto') abrirProduto(r.id); return; }
  if (modalAtual?.tipo === 'produto') { $('#gModal').classList.remove('aberta'); modalAtual = null; if (!$('.gaveta.aberta')) { $('#veu').classList.remove('aberto'); document.body.style.overflow = ''; document.body.classList.remove('modal-aberto'); } }
  fecharGaveta('gMenu');
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
});
// arrastar a gaveta de baixo para fechar (celular)
(() => {
  const g = $('#gModal');
  let y0 = null;
  $('.alca', g).parentElement.addEventListener('touchstart', (e) => { if (e.target.closest('.gaveta-corpo') && $('#modalCorpo').scrollTop > 0) return; if (e.target.closest('.alca, .gaveta-topo')) y0 = e.touches[0].clientY; }, { passive: true });
  g.addEventListener('touchmove', (e) => { if (y0 == null) return; const dy = Math.max(0, e.touches[0].clientY - y0); g.style.transform = `translateY(${dy}px)`; g.style.transition = 'none'; }, { passive: true });
  g.addEventListener('touchend', (e) => { if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; g.style.transform = ''; g.style.transition = ''; y0 = null; if (dy > 110) fecharGaveta('gModal'); });
})();

// ─────────────────────────────── início ───────────────────────────────
(async () => {
  arm = await abrirArmazenamento();
  arm.ouvir(PREVIA ? 'rascunho' : 'publicado', async (bruto) => {
    const novo = completar(bruto);
    await prepararImagens(arm, novo);
    const primeiro = !estado;
    estado = novo;
    document.title = `${estado.loja.nome} · Moda masculina premium`;
    render();
    renderRodape();
    if (!primeiro) {
      // Atualiza o que estiver aberto, sem perder o que o cliente já preencheu.
      if ($('#gSacola').classList.contains('aberta')) renderSacola();
      if ($('#gMenu').classList.contains('aberta')) renderMenu();
      if (modalAtual?.tipo === 'produto') abrirProduto(modalAtual.id, modalAtual.sel?.tamanho);
      if (modalAtual?.tipo === 'checkout') atualizarCheckout();
    }
  });
})();

// No modo pré-visualização o painel pode pedir para rolar até uma seção.
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin) return;
  if (e.data?.tipo === 'ir') location.hash = e.data.hash;
});
