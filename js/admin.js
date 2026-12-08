// Painel do administrador: edita um RASCUNHO, pré-visualiza e só então publica para os clientes.
import { abrirArmazenamento, prepararImagens, urlImagem, guardarNoCache, completar } from './armazenamento.js';
import { EFEITOS, aplicarEfeito } from './efeitos.js';
import { dinheiro, esc, precoFinal, descontoDoProduto, comprimirImagem, soDigitos, buscarCep, calcularFrete } from './regras.js';
import { ESTADO_INICIAL } from './dados.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ico = (n) => `<svg class="ico"><use href="#i-${n}"/></svg>`;
const copia = (o) => JSON.parse(JSON.stringify(o));
const novoId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const slug = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || novoId('c');
const TODOS_TAMANHOS = ['PP', 'P', 'M', 'G', 'GG', 'XG', '36', '38', '40', '42', '44', '46', '48', 'Único'];

let arm, usuario, rasc, pub;
let aba = 'inicio';
let timerSalvar = null;
let filtroProd = { texto: '', cat: '' };

const SECOES = [
  { id: 'inicio', nome: 'Visão geral', icone: 'painel' },
  { id: 'produtos', nome: 'Produtos', icone: 'camiseta' },
  { id: 'categorias', nome: 'Categorias', icone: 'grade' },
  { id: 'banners', nome: 'Página inicial', icone: 'imagem' },
  { id: 'promocoes', nome: 'Descontos e cupons', icone: 'tag' },
  { id: 'frete', nome: 'Frete e entrega', icone: 'caminhao' },
  { id: 'pagamento', nome: 'Pagamento', icone: 'cartao' },
  { id: 'visual', nome: 'Logo e efeitos', icone: 'estrela' },
  { id: 'loja', nome: 'Dados da loja', icone: 'loja' },
  { id: 'medidas', nome: 'Tabela de medidas', icone: 'regua' },
  { id: 'conta', nome: 'Acesso', icone: 'cadeado' },
];

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('visivel');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('visivel'), 2600);
}

// ─────────────────────────────── caminhos (ex.: "produtos.2.preco") ───────────────────────────────
function pegar(obj, caminho) { return caminho.split('.').reduce((o, k) => (o == null ? o : o[k]), obj); }
function definir(obj, caminho, valor) {
  const ks = caminho.split('.');
  const ult = ks.pop();
  const alvo = ks.reduce((o, k) => (o[k] ??= {}), obj);
  alvo[ult] = valor;
}
function lerValor(el) {
  const t = el.dataset.t;
  if (t === 'bool') return el.checked;
  if (t === 'num') { const n = parseFloat(String(el.value).replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; }
  if (t === 'dec') { const n = parseFloat(String(el.value).replace(',', '.')); return Number.isFinite(n) ? n : 0; }
  if (t === 'lista') return el.value.split(',').map((s) => s.trim()).filter(Boolean);
  if (t === 'int') return parseInt(el.value, 10) || 0;
  return el.value;
}
const valorCampo = (v) => (Array.isArray(v) ? v.join(', ') : v ?? '');
const fmtNum = (v) => (v === '' || v == null ? '' : String(v).replace('.', ','));

// ─────────────────────────────── componentes de formulário ───────────────────────────────
function campo(rotulo, caminho, { tipo = 'text', t = '', ajuda = '', ph = '', max = '', area = false, classe = '', prefixo = '', sufixo = '', modo = '' } = {}) {
  const v = pegar(rasc, caminho);
  const val = prefixo === 'R$' ? (Number(v) || 0).toFixed(2).replace('.', ',') : t === 'num' || t === 'dec' ? fmtNum(v) : valorCampo(v);
  const attrs = `class="entrada" data-c="${caminho}" ${t ? `data-t="${t}"` : ''} ${ph ? `placeholder="${esc(ph)}"` : ''} ${max ? `maxlength="${max}"` : ''} ${modo ? `inputmode="${modo}"` : ''}`;
  let input = area ? `<textarea ${attrs} rows="${area === true ? 3 : area}">${esc(val)}</textarea>` : `<input type="${tipo}" ${attrs} value="${esc(val)}">`;
  if (prefixo) input = `<div class="entrada-prefixo"><span>${prefixo}</span>${input}</div>`;
  if (sufixo) input = `<div class="entrada-sufixo">${input}<span>${sufixo}</span></div>`;
  return `<label class="campo ${classe}"><span>${rotulo}</span>${input}${ajuda ? `<small>${ajuda}</small>` : ''}</label>`;
}
const campoPreco = (r, c, o = {}) => campo(r, c, { t: 'dec', prefixo: 'R$', modo: 'decimal', ...o });
const campoPct = (r, c, o = {}) => campo(r, c, { t: 'dec', sufixo: '%', modo: 'decimal', ...o });
function chave(rotulo, caminho, ajuda = '', mini = false) {
  return `<label class="chave ${mini ? 'mini' : ''}">${mini ? '' : `<div><b>${rotulo}</b>${ajuda ? `<small>${ajuda}</small>` : ''}</div>`}<input type="checkbox" data-c="${caminho}" data-t="bool" ${pegar(rasc, caminho) ? 'checked' : ''} aria-label="${esc(rotulo)}"></label>`;
}
function selecao(rotulo, caminho, opcoes, { ajuda = '', classe = '' } = {}) {
  const v = pegar(rasc, caminho);
  return `<label class="campo ${classe}"><span>${rotulo}</span><select class="entrada" data-c="${caminho}">${opcoes.map(([val, nome]) => `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(nome)}</option>`).join('')}</select>${ajuda ? `<small>${ajuda}</small>` : ''}</label>`;
}
function fotoUnica(rotulo, caminho, { alta = false, max = 1400, ajuda = '', original = '' } = {}) {
  const v = pegar(rasc, caminho);
  return `<div class="campo"><span>${rotulo}</span><div class="foto-unica ${alta ? 'alta' : ''}">
    <img src="${esc(urlImagem(v))}" alt="" data-foto-de="${caminho}">
    <label class="btn btn-escuro">${ico('upload')} Trocar foto<input type="file" accept="image/*" hidden data-upload="${caminho}" data-max="${max}"></label>
    ${original && v !== original ? `<button class="btn btn-escuro" data-restaurar="${caminho}" data-valor="${esc(original)}">Restaurar original</button>` : ''}
  </div>${ajuda ? `<small>${ajuda}</small>` : ''}</div>`;
}
const botoesOrdem = (lista, i) => `
  <button class="btn-mini" data-mover="${lista}" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir">${ico('cima')}</button>
  <button class="btn-mini" data-mover="${lista}" data-i="${i}" data-d="1" ${i === pegar(rasc, lista).length - 1 ? 'disabled' : ''} aria-label="Descer">${ico('baixo')}</button>`;

// ─────────────────────────────── salvar e publicar ───────────────────────────────
const limpo = (e) => JSON.stringify({ ...e, atualizadoEm: 0, publicadoEm: 0 });
const temPendencias = () => rasc && pub && limpo(rasc) !== limpo(pub);

function agendarSalvar() {
  clearTimeout(timerSalvar);
  atualizarStatus(true);
  timerSalvar = setTimeout(async () => {
    timerSalvar = null;
    try { await arm.salvarRascunho(rasc); } catch (e) { toast('Erro ao salvar: ' + e.message); }
    atualizarStatus();
  }, 450);
}

function atualizarStatus(salvando = false) {
  const p = temPendencias();
  const st = $('#status');
  if (st) {
    st.className = 'status' + (p ? ' pendente' : '');
    st.textContent = salvando ? 'Salvando rascunho...' : p ? 'Rascunho não publicado' : 'Tudo publicado';
  }
  $('#barraPublicar')?.classList.toggle('visivel', p);
  const n = $('#qtdMudancas');
  if (n) n.textContent = listaMudancas().length;
}

function listaMudancas() {
  if (!rasc || !pub) return [];
  const m = [];
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const pa = new Map(pub.produtos.map((p) => [p.id, p]));
  const ra = new Map(rasc.produtos.map((p) => [p.id, p]));
  rasc.produtos.forEach((p) => { if (!pa.has(p.id)) m.push(`Produto novo: ${p.nome}`); else if (!igual(p, pa.get(p.id))) m.push(`Produto alterado: ${p.nome}`); });
  pub.produtos.forEach((p) => { if (!ra.has(p.id)) m.push(`Produto removido: ${p.nome}`); });
  if (!igual(rasc.produtos.map((p) => p.id), pub.produtos.filter((p) => ra.has(p.id)).map((p) => p.id)) && !m.length) m.push('Ordem dos produtos');
  const nomes = { categorias: 'Categorias', banners: 'Banners da página inicial', beneficios: 'Benefícios', descontos: 'Descontos e cupons', frete: 'Frete e entrega', pagamento: 'Formas de pagamento', medidas: 'Tabela de medidas', loja: 'Dados da loja' };
  for (const [k, n] of Object.entries(nomes)) if (!igual(rasc[k], pub[k])) m.push(n);
  if (!igual(rasc.tema?.logo, pub.tema?.logo)) m.push('Logo');
  if (rasc.tema?.efeito !== pub.tema?.efeito) m.push(`Efeito da logo: ${EFEITOS.find((e) => e.id === rasc.tema.efeito)?.nome || rasc.tema.efeito}`);
  if (!igual(rasc.tema?.aviso, pub.tema?.aviso)) m.push('Faixa de aviso do topo');
  return m;
}

async function publicar() {
  const m = listaMudancas();
  const ok = await confirmar('Publicar para os clientes?', `<p style="margin:0;color:var(--texto-2)">Estas mudanças vão aparecer na hora para quem estiver no site:</p><ul class="mudancas">${m.map((x) => `<li>${esc(x)}</li>`).join('') || '<li>Nenhuma mudança</li>'}</ul>`, 'Publicar agora', 'btn-vermelho');
  if (!ok) return;
  clearTimeout(timerSalvar);
  await arm.publicar(rasc);
  pub = copia(rasc);
  $('.previa')?.remove();
  atualizarStatus();
  toast('Publicado! Os clientes já estão vendo ✓');
}

async function descartar() {
  const ok = await confirmar('Descartar o rascunho?', '<p style="margin:0;color:var(--texto-2)">Todas as mudanças ainda não publicadas serão apagadas e o painel volta a mostrar o que está no ar.</p>', 'Descartar mudanças', 'btn-vermelho');
  if (!ok) return;
  clearTimeout(timerSalvar);
  rasc = copia(pub);
  await arm.salvarRascunho(rasc);
  render();
  toast('Rascunho descartado');
}

// ─────────────────────────────── modais ───────────────────────────────
function abrirModal(titulo, corpo, rodape, { pequeno = false, aoFechar } = {}) {
  $('.modal-adm')?.remove();
  const m = document.createElement('div');
  m.className = 'modal-adm' + (pequeno ? ' pequeno' : '');
  m.innerHTML = `<div class="caixa" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
    <header><h3>${esc(titulo)}</h3><button class="btn-mini" data-fechar-modal aria-label="Fechar">${ico('x')}</button></header>
    <div class="corpo">${corpo}</div>${rodape ? `<footer>${rodape}</footer>` : ''}</div>`;
  const fechar = () => { m.remove(); document.removeEventListener('keydown', esc_); aoFechar?.(); };
  const esc_ = (e) => { if (e.key === 'Escape') fechar(); };
  m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-fechar-modal]')) fechar(); });
  document.addEventListener('keydown', esc_);
  document.body.appendChild(m);
  m._fechar = fechar;
  return m;
}
function confirmar(titulo, corpo, botao = 'Confirmar', classe = 'btn-vermelho') {
  return new Promise((ok) => {
    let resp = false;
    const m = abrirModal(titulo, corpo, `<button class="btn btn-escuro" data-fechar-modal>Cancelar</button><button class="btn ${classe}" id="confirmarSim">${esc(botao)}</button>`, { pequeno: true, aoFechar: () => ok(resp) });
    $('#confirmarSim', m).addEventListener('click', () => { resp = true; m._fechar(); });
    $('#confirmarSim', m).focus();
  });
}

function abrirPrevia(hash = '') {
  clearTimeout(timerSalvar);
  arm.salvarRascunho(rasc).then(atualizarStatus);
  $('.previa')?.remove();
  const p = document.createElement('div');
  p.className = 'previa';
  const disp = window.innerWidth < 760 ? 'total' : 'celular';
  p.innerHTML = `<div class="previa-topo">
      <h3>Pré-visualização<small>Só você vê. Os clientes continuam vendo a versão publicada.</small></h3>
      <div class="dispositivos">${[['celular', 'Celular'], ['tablet', 'Tablet'], ['total', 'Computador']].map(([id, n]) => `<button data-disp="${id}" class="${id === disp ? 'ativo' : ''}">${n}</button>`).join('')}</div>
      <button class="btn btn-escuro" data-fechar-previa>Continuar editando</button>
      <button class="btn btn-vermelho" data-publicar>${ico('foguete')} Publicar</button>
    </div>
    <div class="previa-palco ${disp}"><iframe title="Pré-visualização do site" src="index.html?previa=1${hash}"></iframe></div>`;
  document.body.appendChild(p);
  p.addEventListener('click', (e) => {
    const d = e.target.closest('[data-disp]');
    if (d) { $$('[data-disp]', p).forEach((b) => b.classList.toggle('ativo', b === d)); $('.previa-palco', p).className = 'previa-palco ' + d.dataset.disp; }
    if (e.target.closest('[data-fechar-previa]')) p.remove();
  });
}

// ─────────────────────────────── login ───────────────────────────────
function telaLogin(erro = '') {
  $('#app').innerHTML = `<div class="login"><form class="login-caixa" id="formLogin">
    <span class="logo"><img src="img/logo-jm.png" alt="JM Clothing"></span>
    <h1>Painel do administrador</h1>
    <p>Acesso exclusivo do dono da loja</p>
    <label class="campo"><span>Usuário</span><input class="entrada" id="lgUsuario" autocomplete="username" required autocapitalize="none"></label>
    <label class="campo"><span>Senha</span><div class="senha-caixa"><input class="entrada" id="lgSenha" type="password" autocomplete="current-password" required><button type="button" id="verSenha">MOSTRAR</button></div></label>
    <div class="msg-erro" id="lgErro" ${erro ? '' : 'hidden'}>${esc(erro)}</div>
    <button class="btn btn-vermelho btn-bloco" id="lgEntrar">Entrar</button>
    <a href="index.html" style="text-align:center;font-size:13px;color:var(--texto-3)">← Voltar para a loja</a>
  </form></div>`;
  $('#lgUsuario').focus();
  $('#verSenha').addEventListener('click', (e) => { const s = $('#lgSenha'); s.type = s.type === 'password' ? 'text' : 'password'; e.target.textContent = s.type === 'password' ? 'MOSTRAR' : 'OCULTAR'; });
  $('#formLogin').addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = $('#lgEntrar');
    b.disabled = true; b.textContent = 'Entrando...';
    try {
      usuario = await arm.entrar($('#lgUsuario').value, $('#lgSenha').value);
      iniciarPainel();
    } catch (err) {
      $('#lgErro').hidden = false; $('#lgErro').textContent = err.message;
      b.disabled = false; b.textContent = 'Entrar';
      $('#lgSenha').select();
    }
  });
}

// ─────────────────────────────── estrutura do painel ───────────────────────────────
function iniciarPainel() {
  let prontos = 0;
  const pronto = () => { if (++prontos === 2) render(); };
  arm.ouvir('publicado', async (e) => { e = completar(e); await prepararImagens(arm, e); pub = e; prontos < 2 ? pronto() : atualizarStatus(); });
  arm.ouvir('rascunho', async (e) => {
    e = completar(e);
    await prepararImagens(arm, e);
    if (!rasc) { rasc = e; pronto(); return; }
    // Mudança feita em outra aba/aparelho: aplica se não houver edição em andamento aqui.
    if (!timerSalvar && limpo(e) !== limpo(rasc) && !$('.modal-adm')) { rasc = e; renderConteudo(); }
    atualizarStatus();
  });
}

function render() {
  const nav = SECOES.map((s) => `<button data-aba="${s.id}" class="${aba === s.id ? 'ativa' : ''}">${ico(s.icone)} ${s.nome}</button>`).join('');
  $('#app').innerHTML = `<div class="painel">
    <aside class="lateral">
      <span class="logo"><img src="${esc(urlImagem(rasc.tema.logo))}" alt="JM"></span>
      <nav>${nav}</nav>
      <div class="rodape-lat">
        <a class="btn btn-escuro" href="index.html" target="_blank" rel="noopener">${ico('externo')} Ver site no ar</a>
        <button class="btn btn-escuro" data-sair>${ico('sair')} Sair</button>
        <span style="text-align:center">Conectado como <b style="color:#fff">${esc(usuario)}</b></span>
      </div>
    </aside>
    <div class="principal">
      <header class="topo-adm">
        <span class="logo"><img src="${esc(urlImagem(rasc.tema.logo))}" alt="JM"></span>
        <h1 id="tituloAba"></h1>
        <span class="status" id="status"></span>
        <div class="acoes-adm"><button class="btn btn-escuro" data-previa>${ico('olho')}<span class="so-desk-txt">Pré-visualizar</span></button></div>
      </header>
      <nav class="abas-adm">${nav}</nav>
      <main class="conteudo-adm" id="conteudo"></main>
    </div>
  </div>
  <div class="barra-publicar" id="barraPublicar">
    <p><b>Você tem mudanças não publicadas</b><span id="qtdMudancas">0</span> alteração(ões) · só você está vendo</p>
    <button class="btn btn-escuro" data-descartar>Descartar</button>
    <button class="btn btn-escuro" data-previa>${ico('olho')} Ver</button>
    <button class="btn btn-vermelho" data-publicar>${ico('foguete')} Publicar</button>
  </div>`;
  renderConteudo();
}

function renderConteudo() {
  const s = SECOES.find((x) => x.id === aba);
  $('#tituloAba').textContent = s.nome;
  $$('[data-aba]').forEach((b) => b.classList.toggle('ativa', b.dataset.aba === aba));
  const html = { inicio: secInicio, produtos: secProdutos, categorias: secCategorias, banners: secBanners, promocoes: secPromocoes, frete: secFrete, pagamento: secPagamento, visual: secVisual, loja: secLoja, medidas: secMedidas, conta: secConta }[aba]();
  $('#conteudo').innerHTML = html;
  if (aba === 'visual') ligarEfeitos();
  $$('.lateral .logo img, .topo-adm .logo img').forEach((i) => (i.src = urlImagem(rasc.tema.logo)));
  atualizarStatus();
}

// ─────────────────────────────── seções ───────────────────────────────
function secInicio() {
  const ativos = rasc.produtos.filter((p) => p.ativo !== false);
  const promo = rasc.produtos.filter((p) => descontoDoProduto(p, rasc) > 0);
  const ef = EFEITOS.find((e) => e.id === rasc.tema.efeito);
  return `${arm.modo === 'demo' ? `<div class="aviso-demo"><b>Modo demonstração.</b> As mudanças ficam salvas neste navegador e aparecem ao vivo nas outras abas dele. Para os clientes verem em tempo real em qualquer aparelho, conecte o Firebase (passo a passo no README).</div>` : ''}
  <div class="numeros">
    <div class="numero"><b>${ativos.length}</b><span>produtos à venda</span></div>
    <div class="numero"><b>${rasc.categorias.length}</b><span>categorias</span></div>
    <div class="numero"><b>${promo.length}</b><span>em promoção</span></div>
    <div class="numero"><b>${ef?.icone || '○'}</b><span>efeito: ${esc(ef?.nome || 'nenhum')}</span></div>
  </div>
  <div class="bloco"><h2>Como funciona</h2>
    <p class="ajuda" style="margin-bottom:0">1. Edite o que quiser nas seções ao lado: tudo é salvo sozinho como <b>rascunho</b>.<br>2. Toque em <b>Pré-visualizar</b> para ver o site exatamente como vai ficar (celular, tablet e computador).<br>3. Gostou? Toque em <b>Publicar</b> e os clientes veem na hora. Os clientes nunca veem os testes.</p>
  </div>
  <div class="bloco"><h2>Atalhos</h2><p class="ajuda">O que você mais vai usar</p>
    <div class="atalhos">
      <button class="atalho" data-novo-produto>${ico('mais')}<div><b>Novo produto</b><small>Fotos, preço e tamanhos</small></div></button>
      <button class="atalho" data-aba="promocoes">${ico('tag')}<div><b>Criar promoção</b><small>Desconto geral ou por peça</small></div></button>
      <button class="atalho" data-aba="visual">${ico('estrela')}<div><b>Efeito na logo</b><small>Natal, Ano Novo...</small></div></button>
      <button class="atalho" data-aba="banners">${ico('imagem')}<div><b>Banner principal</b><small>Frase e foto do topo</small></div></button>
      <button class="atalho" data-aba="frete">${ico('caminhao')}<div><b>Valores de frete</b><small>Por região de Palmas</small></div></button>
      <button class="atalho" data-aba="loja">${ico('loja')}<div><b>WhatsApp e endereço</b><small>Contato, SAC, mapa</small></div></button>
    </div>
  </div>`;
}

function linhaProduto(p, i) {
  const pct = descontoDoProduto(p, rasc);
  const cat = rasc.categorias.find((c) => c.id === p.categoria);
  return `<div class="linha-adm ${p.ativo === false ? 'inativo' : ''}">
    <img src="${esc(urlImagem(p.imagens?.[0]) || 'img/logo-jm.png')}" alt="">
    <div style="min-width:0">
      <h3>${esc(p.nome || 'Sem nome')}</h3>
      <div class="meta">
        ${pct ? `<s>${dinheiro(p.preco)}</s>` : ''}<span class="preco-adm">${dinheiro(precoFinal(p, rasc))}</span>
        ${pct ? `<span class="tag vermelha">-${pct}%</span>` : ''}${p.novo ? '<span class="tag branca">Novo</span>' : ''}${p.destaque ? '<span class="tag amarela">Destaque</span>' : ''}
        ${p.ativo === false ? '<span class="tag">Oculto</span>' : ''}<span>${esc(cat?.nome || 'Sem categoria')} · ${esc((p.tamanhos || []).join(' '))}</span>
      </div>
    </div>
    <div class="linha-acoes">
      ${chave('Visível no site', `produtos.${i}.ativo`, '', true)}
      <button class="btn-mini" data-editar-produto="${i}" aria-label="Editar">${ico('editar')}</button>
      <button class="btn-mini so-desk-flex" data-duplicar="${i}" aria-label="Duplicar">${ico('copiar')}</button>
      <button class="btn-mini perigo" data-remover="produtos" data-i="${i}" aria-label="Excluir">${ico('lixo')}</button>
    </div>
  </div>`;
}

function htmlListaProdutos() {
  const t = filtroProd.texto.toLowerCase();
  const lista = rasc.produtos.map((p, i) => [p, i]).filter(([p]) => (!filtroProd.cat || p.categoria === filtroProd.cat) && (!t || p.nome.toLowerCase().includes(t)));
  return lista.map(([p, i]) => linhaProduto(p, i)).join('') || '<p class="ajuda">Nenhum produto encontrado.</p>';
}

function secProdutos() {
  return `<div class="bloco">
    <div class="bloco-topo"><div><h2>Produtos</h2><p class="ajuda">${rasc.produtos.length} cadastrados · use a chave para esconder sem excluir</p></div>
      <button class="btn btn-vermelho" data-novo-produto>${ico('mais')} Novo produto</button></div>
    <div class="busca-adm">
      <input class="entrada" id="filtroTexto" placeholder="Buscar produto..." value="${esc(filtroProd.texto)}">
      <select class="entrada" id="filtroCat"><option value="">Todas as categorias</option>${rasc.categorias.map((c) => `<option value="${esc(c.id)}" ${filtroProd.cat === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select>
    </div>
    <div class="lista-adm" id="listaProdutos">${htmlListaProdutos()}</div>
  </div>`;
}

function editorProduto(i) {
  const p = rasc.produtos[i];
  const base = `produtos.${i}`;
  const fotos = (p.imagens || []).map((f, k) => `<div class="foto ${k === 0 ? 'principal' : ''}">
      <img src="${esc(urlImagem(f))}" alt="">${k === 0 ? '<span class="foto-selo">Capa</span>' : ''}
      <div class="foto-acoes">
        ${k > 0 ? `<button data-capa="${k}" title="Usar como capa" aria-label="Usar como capa">★</button>` : '<span></span>'}
        <button data-tirar-foto="${k}" title="Remover foto" aria-label="Remover foto">✕</button>
      </div></div>`).join('');
  const corpo = `<div class="grade-campos c2">
      ${campo('Nome do produto', `${base}.nome`, { classe: 'inteiro', max: 80, ph: 'Ex.: Camiseta Tommy Faixa' })}
      ${selecao('Categoria', `${base}.categoria`, rasc.categorias.map((c) => [c.id, c.nome]))}
      ${campoPreco('Preço normal', `${base}.preco`)}
      ${campoPct('Desconto desta peça', `${base}.descontoPct`, { ajuda: 'Deixe 0 para sem desconto' })}
      <div class="campo"><span>Preço para o cliente</span><div class="entrada" style="display:flex;align-items:center;gap:10px;background:#0B0B0C" id="precoPrev"></div></div>
      <div class="campo inteiro"><span>Fotos (a primeira é a capa)</span>
        <div class="fotos">${fotos}
          <label class="enviar-foto">${ico('upload')}Adicionar fotos<input type="file" accept="image/*" multiple hidden data-upload-lista="${base}.imagens"></label>
        </div><small>Dica: fotos em pé (retrato) ficam melhores. Elas são reduzidas automaticamente.</small></div>
      <div class="campo inteiro"><span>Tamanhos disponíveis</span><div class="marcadores">
        ${TODOS_TAMANHOS.map((t) => `<label class="marcador"><input type="checkbox" data-tam-prod="${i}" value="${t}" ${(p.tamanhos || []).includes(t) ? 'checked' : ''}><span>${t}</span></label>`).join('')}
      </div></div>
      ${campo('Descrição', `${base}.descricao`, { area: 4, classe: 'inteiro', max: 600, ph: 'Tecido, caimento, detalhes...' })}
    </div>
    <div style="margin-top:8px">
      ${chave('Visível no site', `${base}.ativo`, 'Desligue para esconder sem excluir')}
      ${chave('Destaque na página inicial', `${base}.destaque`, 'Aparece em "Destaques da coleção"')}
      ${chave('Selo "Novo"', `${base}.novo`, 'Mostra a etiqueta de lançamento')}
    </div>`;
  const m = abrirModal(p.nome || 'Novo produto', corpo, `<button class="btn btn-escuro" data-previa-produto="${esc(p.id)}">${ico('olho')} Ver no site</button><button class="btn btn-vermelho" data-fechar-modal>Pronto</button>`, { aoFechar: () => { if (aba === 'produtos' || aba === 'inicio') renderConteudo(); } });
  m.dataset.produto = i;
  atualizarPrecoPrev(i);
  return m;
}
function atualizarPrecoPrev(i) {
  const el = $('#precoPrev');
  if (!el) return;
  const p = rasc.produtos[i];
  const pct = descontoDoProduto(p, rasc);
  el.innerHTML = `<b>${dinheiro(precoFinal(p, rasc))}</b>${pct ? `<s style="color:var(--texto-3)">${dinheiro(p.preco)}</s><span class="tag vermelha">-${pct}%${rasc.descontos.geral.ativo && pct === rasc.descontos.geral.pct && !(p.descontoPct >= pct) ? ' geral' : ''}</span>` : ''}`;
}

function secCategorias() {
  return `<div class="bloco">
    <div class="bloco-topo"><div><h2>Categorias</h2><p class="ajuda">Aparecem no menu, nas abas e nos cartões da página inicial</p></div>
      <button class="btn btn-vermelho" data-nova-categoria>${ico('mais')} Nova categoria</button></div>
    ${rasc.categorias.map((c, i) => `<div class="linha-tabela" style="grid-template-columns:1fr">
      <div class="grade-campos c2">
        ${campo('Nome', `categorias.${i}.nome`, { max: 40 })}
        ${campo('Frase curta', `categorias.${i}.descricao`, { max: 60 })}
        <div class="inteiro">${fotoUnica('Foto do cartão', `categorias.${i}.imagem`, { max: 900 })}</div>
      </div>
      <div class="linha-acoes" style="justify-content:space-between">
        <small style="color:var(--texto-3)">${rasc.produtos.filter((p) => p.categoria === c.id).length} produto(s)</small>
        <div class="linha-acoes">${botoesOrdem('categorias', i)}<button class="btn-mini perigo" data-remover="categorias" data-i="${i}" aria-label="Excluir">${ico('lixo')}</button></div>
      </div>
    </div>`).join('')}
  </div>`;
}

const ALVOS = () => [['colecao', 'Coleção completa'], ...rasc.categorias.map((c) => ['cat:' + c.id, 'Categoria: ' + c.nome]), ...rasc.produtos.map((p) => ['prod:' + p.id, 'Produto: ' + p.nome])];

function secBanners() {
  return `<div class="bloco">
    <div class="bloco-topo"><div><h2>Banners do topo</h2><p class="ajuda">A frase grande e a foto que abrem o site. Com mais de um, eles passam sozinhos.</p></div>
      <button class="btn btn-vermelho" data-novo-banner>${ico('mais')} Novo banner</button></div>
    ${rasc.banners.map((b, i) => `<div class="linha-tabela" style="grid-template-columns:1fr">
      <div class="grade-campos c2">
        ${campo('Etiqueta (texto pequeno)', `banners.${i}.etiqueta`, { max: 30, ph: 'Ex.: NOVA COLEÇÃO' })}
        ${campo('Frase principal', `banners.${i}.titulo`, { max: 40, ph: 'Ex.: PRESENÇA SE VESTE.', ajuda: 'Deixe em branco para não mostrar' })}
        ${campo('Texto de apoio', `banners.${i}.subtitulo`, { max: 140, classe: 'inteiro' })}
        <div class="inteiro">${fotoUnica('Foto de fundo', `banners.${i}.imagem`, { max: 1700, ajuda: 'A foto fica à direita, com o texto por cima à esquerda.' })}</div>
        ${campo('Botão 1 (vermelho)', `banners.${i}.botao`, { max: 24 })}
        ${selecao('Botão 1 leva para', `banners.${i}.alvo`, ALVOS())}
        ${campo('Botão 2 (contorno)', `banners.${i}.botao2`, { max: 24, ajuda: 'Opcional' })}
        ${selecao('Botão 2 leva para', `banners.${i}.alvo2`, [['', '—'], ...ALVOS()])}
      </div>
      <div class="linha-acoes" style="justify-content:flex-end">${botoesOrdem('banners', i)}<button class="btn-mini perigo" data-remover="banners" data-i="${i}" ${rasc.banners.length < 2 ? 'disabled' : ''} aria-label="Excluir">${ico('lixo')}</button></div>
    </div>`).join('')}
  </div>
  <div class="bloco"><h2>Faixa de aviso</h2><p class="ajuda">A tarja vermelha no topo do site</p>
    ${chave('Mostrar faixa', 'tema.aviso.ativo')}
    ${campo('Texto da faixa', 'tema.aviso.texto', { max: 90 })}
  </div>
  <div class="bloco"><h2>Benefícios</h2><p class="ajuda">A faixa logo abaixo do banner</p>
    <div class="grade-campos c2">${rasc.beneficios.map((b, i) => `${campo(`Benefício ${i + 1}`, `beneficios.${i}.titulo`, { max: 30 })}${campo('Detalhe', `beneficios.${i}.texto`, { max: 40 })}`).join('')}</div>
  </div>`;
}

function secPromocoes() {
  const g = rasc.descontos.geral;
  return `<div class="bloco"><h2>Promoção em toda a loja</h2><p class="ajuda">Aplica o mesmo desconto em todos os produtos. Se a peça já tiver um desconto maior, vale o maior.</p>
    ${chave('Ativar promoção geral', 'descontos.geral.ativo', g.ativo ? `Ativa: ${g.pct}% em tudo` : 'Desligada')}
    <div class="grade-campos c2" style="margin-top:10px">
      ${campo('Nome da promoção', 'descontos.geral.nome', { max: 40, ph: 'Ex.: Promoção de Natal', ajuda: 'Aparece no resumo do pedido' })}
      ${campoPct('Desconto', 'descontos.geral.pct')}
    </div>
  </div>
  <div class="bloco"><h2>Desconto por produto</h2><p class="ajuda">Digite a porcentagem só nas peças que quiser</p>
    <div class="lista-adm">${rasc.produtos.map((p, i) => `<div class="linha-adm" style="grid-template-columns:48px 1fr 120px">
      <img src="${esc(urlImagem(p.imagens?.[0]))}" alt="" style="width:48px;height:48px">
      <div><h3>${esc(p.nome)}</h3><div class="meta"><span>${dinheiro(p.preco)}</span>→<span class="preco-adm" data-preco-final="${i}">${dinheiro(precoFinal(p, rasc))}</span></div></div>
      <div class="entrada-sufixo"><input class="entrada" data-c="produtos.${i}.descontoPct" data-t="dec" inputmode="decimal" value="${fmtNum(p.descontoPct || 0)}" aria-label="Desconto de ${esc(p.nome)}"><span>%</span></div>
    </div>`).join('')}</div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px"><button class="btn btn-escuro" data-zerar-descontos>Zerar todos</button></div>
  </div>
  <div class="bloco">
    <div class="bloco-topo"><div><h2>Cupons</h2><p class="ajuda">O cliente digita o código ao finalizar o pedido</p></div><button class="btn btn-vermelho" data-novo-cupom>${ico('mais')} Novo cupom</button></div>
    ${rasc.descontos.cupons.map((c, i) => `<div class="linha-tabela" style="grid-template-columns:1fr 1fr auto;align-items:end">
      ${campo('Código', `descontos.cupons.${i}.codigo`, { max: 20 })}
      ${campoPct('Desconto', `descontos.cupons.${i}.pct`)}
      <div class="linha-acoes">${chave('Cupom ativo', `descontos.cupons.${i}.ativo`, '', true)}<button class="btn-mini perigo" data-remover="descontos.cupons" data-i="${i}" aria-label="Excluir">${ico('lixo')}</button></div>
    </div>`).join('') || '<p class="ajuda">Nenhum cupom criado.</p>'}
  </div>`;
}

function secFrete() {
  return `<div class="bloco"><h2>Testar um CEP</h2><p class="ajuda">Veja qual frete o cliente vai pagar</p>
    <div style="display:flex;gap:10px"><input class="entrada" id="testeCep" inputmode="numeric" placeholder="00000-000" maxlength="9"><button class="btn btn-prata" id="btnTesteCep">Testar</button></div>
    <div id="resTesteCep" style="margin-top:10px"></div>
  </div>
  <div class="bloco">
    <div class="bloco-topo"><div><h2>Regiões de Palmas</h2><p class="ajuda">O frete é escolhido pelo bairro que o CEP retorna. Separe as palavras do bairro por vírgula.</p></div>
      <button class="btn btn-vermelho" data-nova-regiao>${ico('mais')} Nova região</button></div>
    ${rasc.frete.regioes.map((r, i) => `<div class="linha-tabela" style="grid-template-columns:1fr">
      <div class="grade-campos c3">
        ${campo('Nome da região', `frete.regioes.${i}.nome`, { max: 40 })}
        ${campo('Bairros / palavras', `frete.regioes.${i}.palavras`, { t: 'lista', ajuda: 'Ex.: Taquaralto, Aureny' })}
        ${campoPreco('Valor do frete', `frete.regioes.${i}.valor`)}
      </div>
      <div class="linha-acoes" style="justify-content:flex-end">${botoesOrdem('frete.regioes', i)}<button class="btn-mini perigo" data-remover="frete.regioes" data-i="${i}" aria-label="Excluir">${ico('lixo')}</button></div>
    </div>`).join('')}
  </div>
  <div class="bloco"><h2>Regras gerais</h2>
    <div class="grade-campos c2">
      ${campoPreco('Frete para outros bairros de Palmas', 'frete.padrao', { ajuda: 'Quando o bairro não está em nenhuma região acima' })}
      ${campoPreco('Frete grátis acima de', 'frete.gratisAcima', { ajuda: 'Coloque 0 para não ter frete grátis' })}
      ${selecao('Clientes de fora de Palmas', 'frete.foraDePalmas', [['combinar', 'Aceitar e combinar o frete no WhatsApp'], ['bloquear', 'Não aceitar (só Palmas)']], { classe: 'inteiro' })}
    </div>
    <div style="margin-top:8px">${chave('Permitir retirada na loja', 'frete.retirada', 'O cliente busca na loja física sem pagar frete (libera pagamento em dinheiro)')}</div>
  </div>`;
}

function secPagamento() {
  return `<div class="bloco"><h2>Formas de pagamento</h2><p class="ajuda">O pagamento é combinado com você no WhatsApp. Aqui você escolhe o que o cliente pode selecionar.</p>
    ${chave('Pix', 'pagamento.pix', 'Você envia a chave pelo WhatsApp')}
    ${chave('Cartão de crédito', 'pagamento.cartao', 'Link de pagamento ou maquininha')}
    ${chave('Dinheiro', 'pagamento.dinheiro', 'Só aparece quando o cliente escolhe retirar na loja')}
    <div class="grade-campos c2" style="margin-top:10px">${selecao('Parcelar em até', 'pagamento.parcelasMax', Array.from({ length: 12 }, (_, k) => [k + 1, k ? `${k + 1}x sem juros` : 'À vista (1x)']))}</div>
  </div>`;
}

function secVisual() {
  return `<div class="bloco"><h2>Efeito na logo</h2><p class="ajuda">Escolha uma animação para datas especiais. Ela aparece na logo do topo do site.</p>
    <div class="efeitos-grade">${EFEITOS.map((e) => `<label class="efeito-op">
      <input type="radio" name="efeito" data-c="tema.efeito" value="${e.id}" ${rasc.tema.efeito === e.id ? 'checked' : ''}>
      <div class="palco"><span class="logo" data-efeito-demo="${e.id}"><img src="${esc(urlImagem(rasc.tema.logo))}" alt=""></span></div>
      <b>${e.icone} ${esc(e.nome)}</b><small>${esc(e.descricao)}</small>
    </label>`).join('')}</div>
    <button class="btn btn-escuro" style="margin-top:14px" data-previa>${ico('olho')} Ver no site</button>
  </div>
  <div class="bloco"><h2>Logo</h2><p class="ajuda">Use uma imagem PNG com fundo transparente</p>
    ${fotoUnica('Logo da loja', 'tema.logo', { alta: true, max: 700, original: ESTADO_INICIAL.tema.logo })}
  </div>`;
}
function ligarEfeitos() {
  $$('[data-efeito-demo]').forEach((el) => {
    const go = () => aplicarEfeito(el, el.dataset.efeitoDemo, { area: el.closest('.palco') });
    const im = $('img', el);
    im.complete ? go() : im.addEventListener('load', go, { once: true });
  });
}

function secLoja() {
  const l = rasc.loja;
  return `<div class="bloco"><h2>Contato</h2><p class="ajuda">Para onde os pedidos e as conversas são enviados</p>
    <div class="grade-campos c2">
      ${campo('Nome da loja', 'loja.nome', { max: 40 })}
      ${campo('WhatsApp que recebe os pedidos', 'loja.whatsapp', { modo: 'tel', ajuda: 'Com 55 + DDD + número. Ex.: 5563999999999', ph: '5563999999999' })}
      ${campo('Instagram', 'loja.instagram', { ajuda: 'Usuário ou link completo. Ex.: jotamen.store' })}
      ${campo('Horário da loja física', 'loja.horario', { max: 60 })}
      ${campo('Descrição curta (rodapé)', 'loja.descricao', { area: 2, classe: 'inteiro', max: 220 })}
      ${campo('Primeira linha da mensagem do pedido', 'loja.saudacaoPedido', { classe: 'inteiro', max: 100 })}
    </div>
    <a class="btn btn-escuro" style="margin-top:12px" href="https://wa.me/${soDigitos(l.whatsapp)}" target="_blank" rel="noopener">Testar WhatsApp</a>
  </div>
  <div class="bloco"><h2>Loja física e mapa</h2><p class="ajuda">Para achar a latitude e longitude: abra o Google Maps, segure o dedo no local e copie os números que aparecem.</p>
    <div class="grade-campos c2">
      ${campo('Endereço', 'loja.endereco.texto', { classe: 'inteiro', max: 120 })}
      ${campo('Latitude', 'loja.endereco.lat', { t: 'dec', ph: '-10.1806' })}
      ${campo('Longitude', 'loja.endereco.lng', { t: 'dec', ph: '-48.3326' })}
    </div>
    <a class="btn btn-escuro" style="margin-top:12px" href="https://www.google.com/maps/search/?api=1&query=${l.endereco.lat},${l.endereco.lng}" target="_blank" rel="noopener">Conferir no mapa</a>
  </div>
  <div class="bloco"><h2>SAC e dados legais</h2><p class="ajuda">Aparecem no rodapé do site</p>
    <div class="grade-campos c2">
      ${campo('Telefone do SAC', 'loja.sac.telefone', { modo: 'tel' })}
      ${campo('E-mail do SAC', 'loja.sac.email', { tipo: 'email' })}
      ${campo('Horário de atendimento', 'loja.sac.horario', { classe: 'inteiro', max: 80 })}
      ${campo('Razão social', 'loja.razaoSocial', { max: 80, ajuda: 'Opcional' })}
      ${campo('CNPJ', 'loja.cnpj', { max: 18, ph: '00.000.000/0001-00', ajuda: 'Opcional: em branco, não aparece no site' })}
      ${campo('Ano de fundação', 'loja.fundacao', { t: 'int', modo: 'numeric', ajuda: 'Mostra "© 2024–2026" no rodapé' })}
    </div>
  </div>
  <div class="bloco">
    <div class="bloco-topo"><div><h2>Políticas e ajuda</h2><p class="ajuda">Trocas, entregas, privacidade... abrem no rodapé</p></div><button class="btn btn-vermelho" data-nova-politica>${ico('mais')} Nova página</button></div>
    ${(l.politicas || []).map((p, i) => `<div class="linha-tabela" style="grid-template-columns:1fr">
      ${campo('Título', `loja.politicas.${i}.titulo`, { max: 50 })}
      ${campo('Texto', `loja.politicas.${i}.texto`, { area: 5, max: 3000 })}
      <div class="linha-acoes" style="justify-content:flex-end">${botoesOrdem('loja.politicas', i)}<button class="btn-mini perigo" data-remover="loja.politicas" data-i="${i}" aria-label="Excluir">${ico('lixo')}</button></div>
    </div>`).join('')}
  </div>`;
}

function secMedidas() {
  const m = rasc.medidas;
  const tams = Object.keys(m.linhas);
  return `<div class="bloco"><h2>Tabela de medidas</h2><p class="ajuda">Aparece no "Guia de medidas" de cada produto</p>
    <div class="rolagem-x"><table class="tabela-edit">
      <thead><tr><th>Tam.</th>${m.colunas.map((c, k) => `<th><input class="entrada" data-c="medidas.colunas.${k}" value="${esc(c)}" aria-label="Nome da coluna ${k + 1}"></th>`).join('')}</tr></thead>
      <tbody>${tams.map((t) => `<tr><td>${t}</td>${m.linhas[t].map((v, k) => `<td><input class="entrada" data-c="medidas.linhas.${t}.${k}" value="${esc(v)}" aria-label="${t} ${esc(m.colunas[k])}"></td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>
  </div>
  <div class="bloco"><h2>Régua de cintura</h2><p class="ajuda">O cliente arrasta a régua com a medida da cintura e o site sugere o tamanho. Defina a faixa (em cm) de cada tamanho.</p>
    <table class="tabela-edit"><thead><tr><th>Tam.</th><th>De (cm)</th><th>Até (cm)</th></tr></thead>
      <tbody>${Object.keys(m.cintura).map((t) => `<tr><td>${t}</td><td><input class="entrada" data-c="medidas.cintura.${t}.0" data-t="int" inputmode="numeric" value="${m.cintura[t][0]}"></td><td><input class="entrada" data-c="medidas.cintura.${t}.1" data-t="int" inputmode="numeric" value="${m.cintura[t][1]}"></td></tr>`).join('')}</tbody>
    </table>
    <div style="margin-top:14px">${campo('Dica de como medir', 'medidas.dica', { max: 140 })}</div>
  </div>`;
}

function secConta() {
  return `<div class="bloco"><h2>Trocar usuário e senha</h2><p class="ajuda">${arm.modo === 'demo' ? 'No modo demonstração o acesso fica salvo neste navegador. Usuário inicial: admin · senha: jm2026.' : 'Conectado ao Firebase: a senha vale em qualquer aparelho.'}</p>
    <form id="formAcesso" class="grade-campos c2">
      ${arm.modo === 'demo' ? `<label class="campo"><span>Usuário</span><input class="entrada" id="acUsuario" value="${esc(usuario)}" autocomplete="username"></label>` : ''}
      <label class="campo"><span>Senha atual</span><input class="entrada" id="acAtual" type="password" autocomplete="current-password" required></label>
      <label class="campo"><span>Nova senha</span><input class="entrada" id="acNova" type="password" autocomplete="new-password" minlength="6" required></label>
      <label class="campo"><span>Repita a nova senha</span><input class="entrada" id="acNova2" type="password" autocomplete="new-password" minlength="6" required></label>
      <div class="msg-erro inteiro" id="acErro" hidden></div>
      <div class="inteiro"><button class="btn btn-vermelho">Salvar acesso</button></div>
    </form>
  </div>
  <div class="bloco"><h2>Sessão</h2><p class="ajuda">Conectado como <b style="color:#fff">${esc(usuario)}</b> · modo ${arm.modo === 'demo' ? 'demonstração' : 'Firebase (tempo real)'}</p>
    <button class="btn btn-escuro" data-sair>${ico('sair')} Sair do painel</button>
  </div>`;
}

// ─────────────────────────────── imagens ───────────────────────────────
async function enviarImagem(arquivo, max) {
  if (!arquivo.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.');
  const dados = await comprimirImagem(arquivo, max, 0.82);
  const ref = await arm.salvarImagem(dados);
  guardarNoCache(ref, dados);
  return ref;
}

// ─────────────────────────────── eventos ───────────────────────────────
function aoEditar(e) {
  const el = e.target.closest('[data-c]');
  if (!el) return;
  if (e.type === 'input' && (el.type === 'checkbox' || el.type === 'radio' || el.tagName === 'SELECT')) return;
  if (el.type === 'radio' && !el.checked) return;
  const caminho = el.dataset.c;
  definir(rasc, caminho, lerValor(el));
  agendarSalvar();
  // reflexos imediatos na tela
  const mProd = caminho.match(/^produtos\.(\d+)\.(preco|descontoPct|nome)$/);
  if (mProd) {
    atualizarPrecoPrev(+mProd[1]);
    const pf = $(`[data-preco-final="${mProd[1]}"]`);
    if (pf) pf.textContent = dinheiro(precoFinal(rasc.produtos[+mProd[1]], rasc));
    if (mProd[2] === 'nome') { const h = $('.modal-adm header h3'); if (h) h.textContent = el.value || 'Novo produto'; }
  }
  if (/^produtos\.\d+\.ativo$/.test(caminho)) el.closest('.linha-adm')?.classList.toggle('inativo', !el.checked);
  if (caminho === 'descontos.geral.ativo' || caminho === 'descontos.geral.pct') { if (e.type === 'change') renderConteudo(); }
}
document.addEventListener('input', aoEditar);
document.addEventListener('change', aoEditar);

document.addEventListener('change', async (e) => {
  // tamanhos do produto
  if (e.target.dataset.tamProd != null) {
    const p = rasc.produtos[+e.target.dataset.tamProd];
    const marcados = $$(`[data-tam-prod="${e.target.dataset.tamProd}"]:checked`).map((x) => x.value);
    p.tamanhos = TODOS_TAMANHOS.filter((t) => marcados.includes(t));
    agendarSalvar();
  }
  // envio de foto única
  const up = e.target.closest('[data-upload]');
  if (up && up.files[0]) {
    const lbl = up.closest('label');
    lbl.classList.add('carregando');
    try {
      const ref = await enviarImagem(up.files[0], +up.dataset.max || 1400);
      definir(rasc, up.dataset.upload, ref);
      agendarSalvar();
      renderConteudo();
      toast('Foto trocada. Confira na pré-visualização.');
    } catch (err) { toast(err.message); }
    lbl.classList.remove('carregando');
  }
  // várias fotos do produto
  const upl = e.target.closest('[data-upload-lista]');
  if (upl && upl.files.length) {
    const lbl = upl.closest('label');
    lbl.classList.add('carregando');
    const lista = pegar(rasc, upl.dataset.uploadLista) || [];
    try {
      for (const f of upl.files) lista.push(await enviarImagem(f, 1100));
      definir(rasc, upl.dataset.uploadLista, lista);
      agendarSalvar();
      editorProduto(+$('.modal-adm').dataset.produto);
    } catch (err) { toast(err.message); lbl.classList.remove('carregando'); }
  }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'filtroTexto') { filtroProd.texto = e.target.value; $('#listaProdutos').innerHTML = htmlListaProdutos(); }
  if (e.target.id === 'testeCep') e.target.value = soDigitos(e.target.value).slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2');
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'filtroCat') { filtroProd.cat = e.target.value; renderConteudo(); }
});

document.addEventListener('click', async (e) => {
  const alvo = (s) => e.target.closest(s);
  let b;
  if ((b = alvo('[data-aba]'))) { aba = b.dataset.aba; renderConteudo(); window.scrollTo({ top: 0 }); b.scrollIntoView?.({ block: 'nearest', inline: 'center' }); return; }
  if (alvo('[data-publicar]')) return publicar();
  if (alvo('[data-descartar]')) return descartar();
  if (alvo('[data-previa]')) return abrirPrevia();
  if ((b = alvo('[data-previa-produto]'))) { $('.modal-adm')?._fechar(); return abrirPrevia('#/produto/' + encodeURIComponent(b.dataset.previaProduto)); }
  if (alvo('[data-sair]')) { await arm.sair(); location.reload(); return; }

  if (alvo('[data-novo-produto]')) {
    rasc.produtos.unshift({ id: novoId('p'), nome: '', categoria: rasc.categorias[0]?.id || '', preco: 0, descontoPct: 0, imagens: [], destaque: false, ativo: true, novo: true, tamanhos: ['P', 'M', 'G', 'GG'], descricao: '' });
    agendarSalvar();
    if (aba !== 'produtos') { aba = 'produtos'; }
    renderConteudo();
    editorProduto(0);
    setTimeout(() => $('.modal-adm [data-c$=".nome"]')?.focus(), 80);
    return;
  }
  if ((b = alvo('[data-editar-produto]'))) return editorProduto(+b.dataset.editarProduto);
  if ((b = alvo('[data-duplicar]'))) {
    const i = +b.dataset.duplicar;
    const c = { ...copia(rasc.produtos[i]), id: novoId('p'), nome: rasc.produtos[i].nome + ' (cópia)' };
    rasc.produtos.splice(i + 1, 0, c);
    agendarSalvar(); renderConteudo(); toast('Produto duplicado');
    return;
  }
  if ((b = alvo('[data-capa]'))) {
    const i = +$('.modal-adm').dataset.produto;
    const fotos = rasc.produtos[i].imagens;
    fotos.unshift(...fotos.splice(+b.dataset.capa, 1));
    agendarSalvar(); editorProduto(i);
    return;
  }
  if ((b = alvo('[data-tirar-foto]'))) {
    const i = +$('.modal-adm').dataset.produto;
    rasc.produtos[i].imagens.splice(+b.dataset.tirarFoto, 1);
    agendarSalvar(); editorProduto(i);
    return;
  }
  if ((b = alvo('[data-restaurar]'))) { definir(rasc, b.dataset.restaurar, b.dataset.valor); agendarSalvar(); renderConteudo(); return; }
  if ((b = alvo('[data-remover]'))) {
    const lista = pegar(rasc, b.dataset.remover);
    const i = +b.dataset.i;
    const item = lista[i];
    let aviso = '';
    if (b.dataset.remover === 'categorias') {
      const n = rasc.produtos.filter((p) => p.categoria === item.id).length;
      if (n) aviso = `<p style="color:#F2C14E;margin:10px 0 0">${n} produto(s) estão nesta categoria e ficarão sem categoria.</p>`;
    }
    const nome = item.nome || item.titulo || item.codigo || 'este item';
    const ok = await confirmar('Excluir?', `<p style="margin:0;color:var(--texto-2)">Excluir <b style="color:#fff">${esc(nome)}</b>? Os clientes só deixam de ver depois que você publicar.</p>${aviso}`, 'Excluir');
    if (!ok) return;
    lista.splice(i, 1);
    agendarSalvar(); renderConteudo(); toast('Excluído do rascunho');
    return;
  }
  if ((b = alvo('[data-mover]'))) {
    const lista = pegar(rasc, b.dataset.mover);
    const i = +b.dataset.i, j = i + +b.dataset.d;
    if (j < 0 || j >= lista.length) return;
    [lista[i], lista[j]] = [lista[j], lista[i]];
    agendarSalvar(); renderConteudo();
    return;
  }
  if (alvo('[data-nova-categoria]')) {
    const nome = 'Nova categoria';
    let id = slug(nome); while (rasc.categorias.some((c) => c.id === id)) id = slug(nome) + '-' + Math.random().toString(36).slice(2, 5);
    rasc.categorias.push({ id, nome, descricao: '', imagem: 'img/logo-jm.png' });
    agendarSalvar(); renderConteudo();
    $$('[data-c$=".nome"]').pop()?.select();
    return;
  }
  if (alvo('[data-novo-banner]')) { rasc.banners.push({ id: novoId('b'), etiqueta: 'JM CLOTHING', titulo: 'NOVO BANNER', subtitulo: '', imagem: rasc.banners[0]?.imagem || '', botao: 'Ver coleção', alvo: 'colecao', botao2: '', alvo2: '' }); agendarSalvar(); renderConteudo(); return; }
  if (alvo('[data-novo-cupom]')) { rasc.descontos.cupons.push({ codigo: 'CUPOM' + (rasc.descontos.cupons.length + 1), pct: 10, ativo: true }); agendarSalvar(); renderConteudo(); return; }
  if (alvo('[data-nova-regiao]')) { rasc.frete.regioes.push({ id: novoId('r'), nome: 'Nova região', palavras: [], valor: rasc.frete.padrao }); agendarSalvar(); renderConteudo(); return; }
  if (alvo('[data-nova-politica]')) { (rasc.loja.politicas ??= []).push({ id: novoId('pol'), titulo: 'Nova página', texto: '' }); agendarSalvar(); renderConteudo(); return; }
  if (alvo('[data-zerar-descontos]')) { rasc.produtos.forEach((p) => (p.descontoPct = 0)); agendarSalvar(); renderConteudo(); toast('Descontos zerados'); return; }
  if (alvo('#btnTesteCep')) {
    const r = $('#resTesteCep');
    r.innerHTML = '<p class="ajuda">Consultando...</p>';
    try {
      const end = await buscarCep($('#testeCep').value);
      const f = calcularFrete(rasc, end);
      r.innerHTML = `<div class="linha-tabela" style="grid-template-columns:1fr auto;align-items:center"><div><b>${esc(end.rua || '(sem rua)')}</b><div class="ajuda" style="margin:2px 0 0">${esc(end.bairro)} · ${esc(end.cidade)}/${esc(end.uf)} → região <b style="color:#fff">${esc(f.nome)}</b></div></div><b style="font:800 18px var(--fonte-titulo)">${f.bloqueado ? 'Não entrega' : f.aCombinar ? 'A combinar' : dinheiro(f.valor)}</b></div>`;
    } catch (err) { r.innerHTML = `<p class="msg-erro">${esc(err.message)}</p>`; }
  }
});

document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'formAcesso') return;
  e.preventDefault();
  const erro = $('#acErro');
  const nova = $('#acNova').value;
  erro.hidden = true;
  if (nova.length < 6) { erro.hidden = false; erro.textContent = 'A nova senha precisa ter pelo menos 6 caracteres.'; return; }
  if (nova !== $('#acNova2').value) { erro.hidden = false; erro.textContent = 'As senhas novas não são iguais.'; return; }
  try {
    await arm.trocarAcesso($('#acUsuario')?.value || usuario, $('#acAtual').value, nova);
    usuario = (await arm.usuarioAtual()) || usuario;
    toast('Acesso atualizado ✓');
    e.target.reset();
  } catch (err) { erro.hidden = false; erro.textContent = err.message; }
});

// Avisa antes de fechar com mudanças ainda sendo salvas.
window.addEventListener('beforeunload', (e) => { if (timerSalvar) { e.preventDefault(); e.returnValue = ''; } });

// ─────────────────────────────── início ───────────────────────────────
(async () => {
  arm = await abrirArmazenamento();
  usuario = await arm.usuarioAtual();
  usuario ? iniciarPainel() : telaLogin();
})();
