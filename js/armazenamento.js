// Onde os dados da loja ficam guardados.
//
// Existem duas versões do conteúdo:
//  - PUBLICADO: o que os clientes veem no site;
//  - RASCUNHO:  o que o administrador está editando. Só vira "publicado"
//               quando ele confere a pré-visualização e clica em Publicar.
//
// Modo Firebase (firebaseConfig preenchido): Firestore + Auth, tempo real para todos.
// Modo demonstração: localStorage + IndexedDB, tempo real entre abas do mesmo navegador.
import { firebaseConfig } from './firebase-config.js';
import { ESTADO_INICIAL } from './dados.js';

const copia = (o) => JSON.parse(JSON.stringify(o));
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';

async function sha256(txt) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ───────────────────────────── Modo demonstração ─────────────────────────────
class ArmazenamentoLocal {
  modo = 'demo';
  #canal = 'BroadcastChannel' in window ? new BroadcastChannel('jm-loja') : null;
  #ouvintes = { publicado: new Set(), rascunho: new Set() };

  async iniciar() {
    const avisar = (qual) => {
      const v = this.#ler(qual);
      this.#ouvintes[qual].forEach((cb) => cb(v));
    };
    this.#canal?.addEventListener('message', (e) => avisar(e.data));
    window.addEventListener('storage', (e) => {
      if (e.key === 'jm.publicado') avisar('publicado');
      if (e.key === 'jm.rascunho') avisar('rascunho');
    });
  }

  #ler(qual) {
    try {
      const v = localStorage.getItem('jm.' + qual);
      if (v) return JSON.parse(v);
    } catch {}
    if (qual === 'rascunho') return this.#ler('publicado');
    return copia(ESTADO_INICIAL);
  }

  #gravar(qual, estado) {
    localStorage.setItem('jm.' + qual, JSON.stringify(estado));
    this.#canal?.postMessage(qual);
    this.#ouvintes[qual].forEach((cb) => cb(copia(estado)));
  }

  ouvir(qual, cb) {
    this.#ouvintes[qual].add(cb);
    cb(this.#ler(qual));
    return () => this.#ouvintes[qual].delete(cb);
  }

  async salvarRascunho(estado) { this.#gravar('rascunho', { ...estado, atualizadoEm: Date.now() }); }
  async publicar(estado) {
    const e = { ...estado, publicadoEm: Date.now() };
    this.#gravar('publicado', e);
    this.#gravar('rascunho', e);
  }
  async descartarRascunho() { this.#gravar('rascunho', this.#ler('publicado')); }

  // Imagens enviadas pelo painel ficam no IndexedDB (cabe bem mais que o localStorage).
  #db() {
    return new Promise((ok, erro) => {
      const r = indexedDB.open('jm-imagens', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('imagens');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => erro(r.error);
    });
  }
  async salvarImagem(dataUrl) {
    const id = 'img_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const db = await this.#db();
    await new Promise((ok, erro) => {
      const t = db.transaction('imagens', 'readwrite');
      t.objectStore('imagens').put(dataUrl, id);
      t.oncomplete = ok;
      t.onerror = () => erro(t.error);
    });
    return 'db:' + id;
  }
  async lerImagem(id) {
    const db = await this.#db();
    return new Promise((ok) => {
      const r = db.transaction('imagens').objectStore('imagens').get(id);
      r.onsuccess = () => ok(r.result || '');
      r.onerror = () => ok('');
    });
  }

  // Login do administrador (no modo demonstração a senha fica neste navegador).
  async #credencial() {
    try {
      const c = JSON.parse(localStorage.getItem('jm.admin') || 'null');
      if (c) return c;
    } catch {}
    return { usuario: 'admin', hash: await sha256('jm2026') };
  }
  async entrar(usuario, senha) {
    const c = await this.#credencial();
    if (usuario.trim().toLowerCase() !== c.usuario.toLowerCase() || (await sha256(senha)) !== c.hash) {
      throw new Error('Usuário ou senha incorretos.');
    }
    sessionStorage.setItem('jm.sessao', c.usuario);
    return c.usuario;
  }
  async sair() { sessionStorage.removeItem('jm.sessao'); }
  async usuarioAtual() { return sessionStorage.getItem('jm.sessao'); }
  async trocarAcesso(usuario, senhaAtual, novaSenha) {
    const c = await this.#credencial();
    if ((await sha256(senhaAtual)) !== c.hash) throw new Error('Senha atual incorreta.');
    const nova = { usuario: usuario.trim() || c.usuario, hash: await sha256(novaSenha) };
    localStorage.setItem('jm.admin', JSON.stringify(nova));
    sessionStorage.setItem('jm.sessao', nova.usuario);
  }
}

// ──────────────────────────────── Modo Firebase ──────────────────────────────
class ArmazenamentoFirebase {
  modo = 'firebase';
  #fs; #auth; #db; #a;

  async iniciar() {
    const [{ initializeApp }, fs, auth] = await Promise.all([
      import(FB + 'firebase-app.js'),
      import(FB + 'firebase-firestore.js'),
      import(FB + 'firebase-auth.js'),
    ]);
    const app = initializeApp(firebaseConfig);
    this.#fs = fs;
    this.#auth = auth;
    this.#db = fs.getFirestore(app);
    this.#a = auth.getAuth(app);
    await new Promise((ok) => auth.onAuthStateChanged(this.#a, () => ok(), () => ok()));
  }

  #doc(qual) { return this.#fs.doc(this.#db, 'loja', qual); }

  ouvir(qual, cb) {
    return this.#fs.onSnapshot(
      this.#doc(qual),
      (s) => {
        if (s.exists()) return cb(s.data());
        if (qual === 'rascunho') return this.#fs.getDoc(this.#doc('publicado')).then((p) => cb(p.exists() ? p.data() : copia(ESTADO_INICIAL)));
        cb(copia(ESTADO_INICIAL));
      },
      () => cb(copia(ESTADO_INICIAL)),
    );
  }

  async salvarRascunho(estado) { await this.#fs.setDoc(this.#doc('rascunho'), { ...estado, atualizadoEm: Date.now() }); }
  async publicar(estado) {
    const e = { ...estado, publicadoEm: Date.now() };
    await this.#fs.setDoc(this.#doc('publicado'), e);
    await this.#fs.setDoc(this.#doc('rascunho'), e);
  }
  async descartarRascunho() {
    const p = await this.#fs.getDoc(this.#doc('publicado'));
    await this.#fs.setDoc(this.#doc('rascunho'), p.exists() ? p.data() : copia(ESTADO_INICIAL));
  }

  // Fotos comprimidas no navegador e guardadas no Firestore (dispensa o Storage pago).
  async salvarImagem(dataUrl) {
    const ref = await this.#fs.addDoc(this.#fs.collection(this.#db, 'imagens'), { dados: dataUrl, criadoEm: Date.now() });
    return 'db:' + ref.id;
  }
  async lerImagem(id) {
    const s = await this.#fs.getDoc(this.#fs.doc(this.#db, 'imagens', id));
    return s.exists() ? s.data().dados : '';
  }

  async entrar(usuario, senha) {
    const email = usuario.includes('@') ? usuario : `${usuario}@jmclothing.app`;
    try {
      await this.#auth.signInWithEmailAndPassword(this.#a, email.trim(), senha);
    } catch {
      throw new Error('Usuário ou senha incorretos.');
    }
    return usuario;
  }
  async sair() { await this.#auth.signOut(this.#a); }
  async usuarioAtual() { return this.#a.currentUser?.email?.replace('@jmclothing.app', '') || null; }
  async trocarAcesso(_usuario, senhaAtual, novaSenha) {
    const u = this.#a.currentUser;
    const cred = this.#auth.EmailAuthProvider.credential(u.email, senhaAtual);
    await this.#auth.reauthenticateWithCredential(u, cred).catch(() => { throw new Error('Senha atual incorreta.'); });
    await this.#auth.updatePassword(u, novaSenha);
  }
}

let instancia;
export async function abrirArmazenamento() {
  if (instancia) return instancia;
  instancia = firebaseConfig ? new ArmazenamentoFirebase() : new ArmazenamentoLocal();
  try {
    await instancia.iniciar();
  } catch (e) {
    console.warn('Firebase indisponível, usando modo demonstração.', e);
    instancia = new ArmazenamentoLocal();
    await instancia.iniciar();
  }
  return instancia;
}

// ─────────────────────────────── Imagens (cache) ─────────────────────────────
const cacheImg = new Map();
/** Carrega para a memória as imagens enviadas pelo painel (referências "db:"). */
export async function prepararImagens(arm, estado) {
  const refs = new Set();
  JSON.stringify(estado, (k, v) => {
    if (typeof v === 'string' && v.startsWith('db:')) refs.add(v.slice(3));
    return v;
  });
  await Promise.all([...refs].filter((id) => !cacheImg.has(id)).map(async (id) => cacheImg.set(id, await arm.lerImagem(id))));
}
export function urlImagem(ref) {
  if (!ref) return '';
  if (ref.startsWith('db:')) return cacheImg.get(ref.slice(3)) || '';
  return ref;
}
export function guardarNoCache(ref, dataUrl) {
  if (ref?.startsWith('db:')) cacheImg.set(ref.slice(3), dataUrl);
}

/** Completa um estado salvo com os campos novos que surgirem em versões futuras do site. */
export function completar(estado, base = ESTADO_INICIAL) {
  if (!estado || typeof estado !== 'object') return copia(base);
  const r = { ...estado };
  for (const [k, v] of Object.entries(base)) {
    if (r[k] === undefined) r[k] = copia(v);
    else if (v && typeof v === 'object' && !Array.isArray(v) && r[k] && typeof r[k] === 'object' && !Array.isArray(r[k])) r[k] = completar(r[k], v);
  }
  return r;
}
