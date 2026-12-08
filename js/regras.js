// Regras de negócio compartilhadas pela loja e pelo painel.

export const dinheiro = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const soDigitos = (s) => String(s ?? '').replace(/\D/g, '');
export const formatarCep = (s) => soDigitos(s).slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2');
const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Desconto que vale para o produto: o maior entre o dele e a promoção geral. */
export function descontoDoProduto(produto, estado) {
  const proprio = Number(produto.descontoPct) || 0;
  const g = estado.descontos?.geral;
  const geral = g?.ativo ? Number(g.pct) || 0 : 0;
  return Math.max(proprio, geral);
}

export function precoFinal(produto, estado) {
  const pct = descontoDoProduto(produto, estado);
  return Math.round(produto.preco * (1 - pct / 100) * 100) / 100;
}

export function cupomValido(estado, codigo) {
  const c = (estado.descontos?.cupons || []).find((x) => x.ativo && x.codigo.toUpperCase() === String(codigo || '').trim().toUpperCase());
  return c || null;
}

/** Totais do carrinho. itens: [{produto, tamanho, qtd}] */
export function calcularTotais(estado, itens, { cupom, frete } = {}) {
  let bruto = 0;
  let comDesconto = 0;
  for (const i of itens) {
    bruto += i.produto.preco * i.qtd;
    comDesconto += precoFinal(i.produto, estado) * i.qtd;
  }
  const descontoProdutos = bruto - comDesconto;
  const c = cupom ? cupomValido(estado, cupom) : null;
  const descontoCupom = c ? Math.round(comDesconto * c.pct) / 100 : 0;
  const subtotal = comDesconto - descontoCupom;
  const gratis = estado.frete?.gratisAcima > 0 && subtotal >= estado.frete.gratisAcima;
  const valorFrete = frete?.valor != null && !gratis ? frete.valor : 0;
  return {
    bruto,
    descontoProdutos,
    cupom: c,
    descontoCupom,
    subtotal,
    freteGratis: gratis && frete?.valor != null,
    frete: valorFrete,
    total: subtotal + valorFrete,
  };
}

/** Busca o endereço do CEP nos Correios (ViaCEP). */
export async function buscarCep(cep) {
  const d = soDigitos(cep);
  if (d.length !== 8) throw new Error('Digite os 8 números do CEP.');
  let r;
  try {
    r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
  } catch {
    throw new Error('Não foi possível consultar o CEP agora. Preencha o endereço abaixo.');
  }
  const j = await r.json().catch(() => ({ erro: true }));
  if (j.erro) throw new Error('CEP não encontrado. Confira os números ou preencha o endereço abaixo.');
  return {
    cep: formatarCep(d),
    rua: j.logradouro || '',
    bairro: j.bairro || '',
    cidade: j.localidade || '',
    uf: j.uf || '',
  };
}

/** Região e valor do frete a partir do endereço. */
export function calcularFrete(estado, endereco) {
  const f = estado.frete;
  const cidade = semAcento(endereco.cidade);
  if (cidade && cidade !== 'palmas') {
    return f.foraDePalmas === 'bloquear'
      ? { bloqueado: true, nome: 'Fora de Palmas', valor: null, texto: 'No momento entregamos apenas em Palmas.' }
      : { nome: 'Fora de Palmas', valor: null, aCombinar: true, texto: 'Frete a combinar pelo WhatsApp.' };
  }
  const alvo = semAcento(`${endereco.bairro} ${endereco.rua}`);
  for (const r of f.regioes) {
    if (r.palavras.some((p) => p && alvo.includes(semAcento(p)))) return { nome: r.nome, valor: Number(r.valor) || 0 };
  }
  return { nome: 'Outros bairros de Palmas', valor: Number(f.padrao) || 0 };
}

/** Tamanho sugerido pela cintura informada (régua de medidas). */
export function tamanhoPelaCintura(estado, cm) {
  const faixas = estado.medidas?.cintura || {};
  for (const [t, [min, max]] of Object.entries(faixas)) if (cm >= min && cm <= max) return t;
  const ord = Object.entries(faixas).sort((a, b) => a[1][0] - b[1][0]);
  if (!ord.length) return '';
  if (cm < ord[0][1][0]) return ord[0][0];
  return ord[ord.length - 1][0];
}

export const NOMES_PAGAMENTO = { pix: 'Pix', cartao: 'Cartão de crédito', dinheiro: 'Dinheiro (na retirada)' };

/** Mensagem pronta que chega no WhatsApp do dono da loja. */
export function montarMensagem(estado, pedido) {
  const { itens, apelido, entrega, endereco, frete, pagamento, parcelas, cupom, cintura } = pedido;
  const t = calcularTotais(estado, itens, { cupom, frete: entrega === 'entrega' ? frete : null });
  const L = [];
  L.push(estado.loja.saudacaoPedido || 'Olá! Quero finalizar meu pedido:');
  L.push('');
  L.push(`👤 *Cliente:* ${apelido}`);
  L.push('');
  L.push('🛍️ *Itens do pedido*');
  itens.forEach((i, n) => {
    const pct = descontoDoProduto(i.produto, estado);
    const unit = precoFinal(i.produto, estado);
    L.push(`${n + 1}. ${i.produto.nome}`);
    L.push(`   Tamanho: *${i.tamanho}* · Qtd: ${i.qtd} · ${dinheiro(unit * i.qtd)}${pct ? ` (-${pct}%, de ${dinheiro(i.produto.preco * i.qtd)})` : ''}`);
  });
  if (cintura) L.push(`📏 Cintura informada: ${cintura} cm`);
  L.push('');
  L.push(`Subtotal: ${dinheiro(t.bruto)}`);
  const descontos = [];
  if (t.descontoProdutos > 0.004) {
    const g = estado.descontos?.geral;
    descontos.push(`${dinheiro(t.descontoProdutos)} em promoções${g?.ativo ? ` (${g.nome || 'promoção'} ${g.pct}%)` : ''}`);
  }
  if (t.descontoCupom > 0) descontos.push(`${dinheiro(t.descontoCupom)} do cupom ${t.cupom.codigo} (${t.cupom.pct}%)`);
  L.push(descontos.length ? `🏷️ Desconto aplicado: -${descontos.join(' + -')}` : '🏷️ Desconto aplicado: nenhum');
  if (entrega === 'entrega') {
    if (frete?.aCombinar) L.push(`🚚 Frete (${frete.nome}): a combinar`);
    else L.push(`🚚 Frete (${frete.nome}): ${t.freteGratis ? 'GRÁTIS' : dinheiro(t.frete)}`);
  } else {
    L.push('🏬 Retirada na loja: sem frete');
  }
  L.push(`💰 *TOTAL: ${dinheiro(t.total)}*${frete?.aCombinar && entrega === 'entrega' ? ' + frete' : ''}`);
  L.push('');
  L.push(`💳 *Pagamento:* ${NOMES_PAGAMENTO[pagamento]}${pagamento === 'cartao' && parcelas > 1 ? ` em ${parcelas}x de ${dinheiro(t.total / parcelas)}` : ''}`);
  L.push('');
  if (entrega === 'entrega') {
    L.push('📍 *Endereço de entrega*');
    L.push(`${endereco.rua}${endereco.numero ? `, ${endereco.numero}` : ''}`);
    L.push(`${endereco.bairro} · ${endereco.cidade}${endereco.uf ? '/' + endereco.uf : ''}`);
    L.push(`CEP ${endereco.cep}`);
    if (endereco.referencia) L.push(`Referência: ${endereco.referencia}`);
  } else {
    L.push(`📍 *Retirada na loja:* ${estado.loja.endereco.texto}`);
  }
  return L.join('\n');
}

export function linkWhatsApp(numero, texto) {
  return `https://wa.me/${soDigitos(numero)}?text=${encodeURIComponent(texto)}`;
}

/** Reduz a foto no navegador antes de guardar (JPEG até 1000 px). */
export function comprimirImagem(arquivo, max = 1000, qualidade = 0.82) {
  return new Promise((ok, erro) => {
    const leitor = new FileReader();
    leitor.onerror = () => erro(new Error('Não foi possível ler a imagem.'));
    leitor.onload = () => {
      const img = new Image();
      img.onerror = () => erro(new Error('Arquivo de imagem inválido.'));
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const png = arquivo.type === 'image/png';
        ok(c.toDataURL(png ? 'image/png' : 'image/jpeg', qualidade));
      };
      img.src = leitor.result;
    };
    leitor.readAsDataURL(arquivo);
  });
}

export const linksMapa = (loja) => {
  const { lat, lng, texto } = loja.endereco;
  const q = encodeURIComponent(texto);
  return {
    google: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    apple: `https://maps.apple.com/?ll=${lat},${lng}&q=${encodeURIComponent(loja.nome)}&address=${q}`,
    embed: `https://www.google.com/maps?q=${lat},${lng}&z=16&output=embed`,
  };
};
