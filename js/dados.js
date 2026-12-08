// Conteúdo inicial da loja. Tudo aqui pode ser alterado pelo painel do administrador.
export const TAMANHOS = ['P', 'M', 'G', 'GG'];

export const ESTADO_INICIAL = {
  versao: 1,
  loja: {
    nome: 'JM Clothing',
    descricao: 'Moda masculina premium, urbana e atemporal. Peças versáteis, com caimento impecável, que unem estilo, qualidade e presença.',
    whatsapp: '5563999999999',
    instagram: 'jotamen.store',
    horario: 'Seg. a sáb. · 9h às 19h',
    endereco: {
      texto: 'Av. Juscelino Kubitschek, Quadra 104 Norte, Palmas - TO',
      lat: -10.1806,
      lng: -48.3326,
    },
    saudacaoPedido: 'Olá, JM Clothing! Quero finalizar meu pedido:',
    sac: {
      telefone: '(63) 99999-9999',
      email: 'contato@jmclothing.com.br',
      horario: 'Seg. a sex. das 9h às 18h · Sáb. das 9h às 13h',
    },
    razaoSocial: 'JM Clothing Moda Masculina LTDA',
    cnpj: '00.000.000/0001-00',
    fundacao: 2024,
    politicas: [
      {
        id: 'trocas', titulo: 'Trocas e devoluções',
        texto: 'Você pode trocar sua peça em até 7 dias após o recebimento, desde que ela esteja sem uso, com etiqueta e na embalagem original.\n\nPara trocar, fale com a gente pelo WhatsApp informando o número do pedido. A primeira troca por tamanho é gratuita em Palmas.\n\nDe acordo com o Código de Defesa do Consumidor, compras feitas fora da loja física podem ser devolvidas em até 7 dias com reembolso integral.',
      },
      {
        id: 'entrega', titulo: 'Entregas e frete',
        texto: 'Entregamos em toda Palmas - TO. O valor do frete é calculado pelo CEP no momento da compra.\n\nPedidos confirmados até as 15h saem no mesmo dia (seg. a sáb.). Você também pode retirar sem custo na nossa loja física.\n\nPara outras cidades, o frete é combinado pelo WhatsApp.',
      },
      {
        id: 'privacidade', titulo: 'Política de privacidade',
        texto: 'Usamos seu nome, endereço e telefone apenas para entregar o seu pedido e falar com você sobre ele.\n\nNão vendemos nem compartilhamos seus dados com terceiros. Os dados preenchidos no site ficam salvos somente no seu aparelho, e você pode apagá-los em "Minha conta" a qualquer momento (LGPD - Lei 13.709/2018).',
      },
      {
        id: 'como-comprar', titulo: 'Como comprar',
        texto: '1. Escolha a peça e o tamanho (use o guia de medidas se tiver dúvida).\n2. Adicione à sacola e toque em Comprar.\n3. Informe seu nome, o CEP e a forma de pagamento.\n4. Toque em "Finalizar no WhatsApp": o pedido chega pronto para a nossa equipe, que confirma tudo com você.',
      },
    ],
  },
  tema: {
    logo: 'img/logo-jm.png',
    efeito: 'natal',
    aviso: { ativo: true, texto: 'Frete grátis em Palmas nas compras acima de R$ 399' },
  },
  banners: [
    {
      id: 'b1',
      etiqueta: 'JM CLOTHING',
      titulo: 'PRESENÇA SE VESTE.',
      subtitulo: 'Moda masculina premium para quem valoriza estilo, presença e atitude.',
      imagem: 'img/hero-casual-premium.jpg',
      botao: 'Comprar agora',
      alvo: 'colecao',
      botao2: 'Ver coleção',
      alvo2: 'cat:camisetas',
    },
    {
      id: 'b2',
      etiqueta: 'NOVA COLEÇÃO',
      titulo: 'JEANS TREZZE',
      subtitulo: 'Lavagens exclusivas, caimento reto e acabamento premium.',
      imagem: 'img/calca-trezze-preta.jpg',
      botao: 'Ver jeans',
      alvo: 'cat:jeans',
      botao2: '',
      alvo2: '',
    },
  ],
  beneficios: [
    { icone: 'caminhao', titulo: 'Entrega rápida', texto: 'Em toda Palmas' },
    { icone: 'escudo', titulo: 'Compra segura', texto: 'Finalize pelo WhatsApp' },
    { icone: 'cartao', titulo: 'Parcele em até 12x', texto: 'No cartão de crédito' },
    { icone: 'troca', titulo: 'Troca facilitada', texto: 'Em até 7 dias' },
  ],
  categorias: [
    { id: 'camisetas', nome: 'Camisetas', descricao: 'Essenciais e premium', imagem: 'img/camiseta-lacoste-azul.jpg' },
    { id: 'jeans', nome: 'Calças Jeans', descricao: 'Conforto e estilo', imagem: 'img/calca-trezze-cinza.jpg' },
    { id: 'combos', nome: 'Combos', descricao: 'Looks completos', imagem: 'img/combo-tommy-trezze.jpg' },
    { id: 'acessorios', nome: 'Acessórios', descricao: 'Detalhes que elevam', imagem: 'img/bone-monograma-preto.jpg' },
  ],
  produtos: [
    {
      id: 'p1', nome: 'Camiseta Tommy Faixa', categoria: 'camisetas', preco: 189.9, descontoPct: 0,
      imagens: ['img/camiseta-tommy-faixa.jpg'], destaque: true, ativo: true, novo: true,
      tamanhos: ['P', 'M', 'G', 'GG'],
      descricao: 'Camiseta preta em algodão com faixas branca e vermelha no peito e bandeira bordada. Caimento regular.',
    },
    {
      id: 'p2', nome: 'Calça Jeans Trezze Cinza', categoria: 'jeans', preco: 289.9, descontoPct: 0,
      imagens: ['img/calca-trezze-cinza.jpg'], destaque: true, ativo: true, novo: false,
      tamanhos: ['P', 'M', 'G', 'GG'],
      descricao: 'Jeans cinza estonado com rasgos, detalhes em azul e etiqueta Trezze. Modelagem reta.',
    },
    {
      id: 'p3', nome: 'Camiseta Lacoste Básica', categoria: 'camisetas', preco: 199.9, descontoPct: 0,
      imagens: ['img/camiseta-lacoste-azul.jpg'], destaque: true, ativo: true, novo: false,
      tamanhos: ['P', 'M', 'G', 'GG'],
      descricao: 'Camiseta azul claro em malha macia, com o crocodilo bordado no peito.',
    },
    {
      id: 'p4', nome: 'Calça Jeans Trezze Preta', categoria: 'jeans', preco: 299.9, descontoPct: 10,
      imagens: ['img/calca-trezze-preta.jpg'], destaque: true, ativo: true, novo: true,
      tamanhos: ['P', 'M', 'G', 'GG'],
      descricao: 'Jeans preto estonado com textura, botões e etiqueta azuis. Modelagem reta.',
    },
    {
      id: 'p5', nome: 'Boné Monograma Preto', categoria: 'acessorios', preco: 129.9, descontoPct: 0,
      imagens: ['img/bone-monograma-preto.jpg'], destaque: false, ativo: true, novo: false,
      tamanhos: ['Único'],
      descricao: 'Boné preto com estampa monograma em relevo e regulagem traseira.',
    },
    {
      id: 'p6', nome: 'Combo Tommy + Trezze Cinza', categoria: 'combos', preco: 479.8, descontoPct: 6,
      imagens: ['img/combo-tommy-trezze.jpg'], destaque: false, ativo: true, novo: false,
      tamanhos: ['P', 'M', 'G', 'GG'],
      descricao: 'Look completo: Camiseta Tommy Faixa + Calça Jeans Trezze Cinza.',
    },
    {
      id: 'p7', nome: 'Combo Lacoste + Trezze Preta + Boné', categoria: 'combos', preco: 629.7, descontoPct: 8,
      imagens: ['img/combo-lacoste-trezze-bone.jpg'], destaque: false, ativo: true, novo: true,
      tamanhos: ['P', 'M', 'G', 'GG'],
      descricao: 'Look completo: Camiseta Lacoste Básica + Calça Jeans Trezze Preta + Boné Monograma.',
    },
  ],
  descontos: {
    geral: { ativo: false, pct: 10, nome: 'Promoção de Natal' },
    cupons: [{ codigo: 'JM10', pct: 10, ativo: true }],
  },
  frete: {
    regioes: [
      { id: 'r1', nome: 'Plano Diretor Norte', palavras: ['Plano Diretor Norte'], valor: 8 },
      { id: 'r2', nome: 'Plano Diretor Sul', palavras: ['Plano Diretor Sul'], valor: 10 },
      { id: 'r3', nome: 'Taquaralto e Aurenys', palavras: ['Taquaralto', 'Aureny'], valor: 15 },
      { id: 'r4', nome: 'Taquari e região sul', palavras: ['Taquari', 'Bertaville', 'Lago Sul', 'Santa Fé', 'Morada do Sol', 'Irmã Dulce', 'Jardim Aeroporto', 'Sol Nascente'], valor: 18 },
    ],
    padrao: 20,
    gratisAcima: 399,
    retirada: true,
    foraDePalmas: 'combinar', // 'combinar' (frete combinado no WhatsApp) ou 'bloquear'
  },
  pagamento: { pix: true, cartao: true, dinheiro: true, parcelasMax: 12 },
  medidas: {
    colunas: ['Peito (cm)', 'Comprimento (cm)', 'Cintura (cm)'],
    linhas: {
      P: [96, 68, '72–78'],
      M: [102, 71, '79–84'],
      G: [108, 74, '85–90'],
      GG: [114, 77, '91–98'],
    },
    cintura: { P: [72, 78], M: [79, 84], G: [85, 90], GG: [91, 98] },
    dica: 'Meça a cintura na altura do umbigo, com a fita justa, sem apertar.',
  },
};
