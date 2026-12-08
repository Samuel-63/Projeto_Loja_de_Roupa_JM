# JM · Catálogo com pedido pelo WhatsApp

**🔗 Acesse o catálogo:** https://samuel-63.github.io/Projeto_Loja_de_Roupa_JM/  
**🔐 Painel do dono:** https://samuel-63.github.io/Projeto_Loja_de_Roupa_JM/admin.html

Catálogo online da **JM** (moda masculina premium · Palmas - TO). Não é uma loja virtual com pagamento: é um **link** onde o cliente vê as peças, escolhe o tamanho, informa os dados de entrega e **finaliza o pedido no WhatsApp** do dono da loja, que combina o pagamento.

- `index.html`: o catálogo (o link que vai para os clientes)
- `admin.html`: o painel do dono (login com usuário e senha)

## O que o cliente faz

1. Navega pelas categorias (Camisetas, Calças Jeans, Combos, Acessórios), busca e favorita peças.
2. Abre a peça e escolhe o **tamanho (P ao GG)**. É obrigatório e conta com o **guia de medidas** (tabela e régua de cintura que sugere o tamanho).
3. Na sacola, toca em **Comprar** e preenche o que é obrigatório:
   - **nome ou apelido**;
   - **entrega ou retirada**. Na entrega, o **CEP** busca o endereço sozinho (ViaCEP); o cliente pode **corrigir** e adicionar **número/lote** e **ponto de referência**. O **frete** é calculado pela região de Palmas;
   - **pagamento**: Pix, cartão (com parcelas) ou dinheiro (só na retirada);
   - cupom de desconto (opcional).
4. **Finalizar no WhatsApp** abre a conversa com a mensagem pronta: peças, tamanhos, quantidades, descontos, frete, total, forma de pagamento e endereço completo.

Também tem botão flutuante de **WhatsApp** (falar com o dono) e **Instagram**, mapa da loja física (abre no Google Maps ou no Apple Maps), SAC, políticas (trocas, entregas, privacidade), CNPJ e ano no rodapé.

## O que o dono faz no painel (`admin.html`)

Login inicial no modo demonstração: **usuário `admin` · senha `jm2026`**. Troque em *Acesso*.

| Seção | O que dá para mudar |
|---|---|
| Produtos | adicionar, editar, duplicar, esconder, excluir; fotos (várias, com capa), preço, desconto da peça, tamanhos, destaque, selo "Novo" |
| Categorias | nome, frase, foto, ordem |
| Página inicial | banners (frase principal, foto, botões), faixa de aviso, benefícios |
| Descontos e cupons | promoção em toda a loja, desconto por produto, cupons |
| Frete e entrega | valor por região/bairro, frete padrão, frete grátis acima de, retirada na loja, fora de Palmas; **testar CEP** |
| Pagamento | Pix, cartão, dinheiro, máximo de parcelas |
| Logo e efeitos | trocar a logo e escolher efeito animado (Natal, Ano Novo, Black Friday, Namorados, Carnaval, Dia dos Pais, Brilho) |
| Dados da loja | WhatsApp, Instagram, endereço e mapa, SAC, razão social, CNPJ, políticas |
| Tabela de medidas | medidas de cada tamanho e faixas de cintura da régua |

**Rascunho → pré-visualizar → publicar.** Tudo que o dono edita fica salvo como *rascunho*. Com **Pré-visualizar** ele vê o site como vai ficar (celular, tablet e computador). Só ao tocar em **Publicar** os clientes recebem as mudanças, e recebem na hora, sem recarregar a página.

> 📘 **Vai editar o código à mão?** Veja o guia [COMO-EDITAR.md](COMO-EDITAR.md): onde mudar cada coisa, como achar erros e como enviar para o ar.

## Como rodar no computador

Os arquivos usam módulos JavaScript, então precisam de um servidor local (abrir com dois cliques não funciona):

```bash
# com Node.js instalado, dentro da pasta do projeto:
npx serve .
# ou, no VS Code: instale a extensão "Live Server" e clique em "Go Live"
```

Depois abra `http://localhost:3000` (catálogo) e `http://localhost:3000/admin.html` (painel).

## Modo demonstração x tempo real (Firebase)

Sem configuração, o site roda em **modo demonstração**: os dados ficam no navegador (localStorage + IndexedDB) e o painel atualiza o catálogo ao vivo **nas abas do mesmo navegador**. Serve para testar.

Para o dono publicar e **todos os clientes verem em tempo real**, conecte o Firebase (plano gratuito):

1. Crie um projeto em <https://console.firebase.google.com>.
2. **Firestore Database** → *Criar banco de dados* (modo produção).
3. **Authentication** → *Método de login* → ative **E-mail/senha** → *Usuários* → adicione `admin@jmclothing.app` com uma senha forte. No painel, o login passa a ser `admin` + essa senha.
4. **Firestore → Regras**: cole o conteúdo de `firestore.rules` e publique.
5. **Configurações do projeto → Seus apps → Web (`</>`)**: copie o objeto `firebaseConfig` e cole em `js/firebase-config.js`.
6. Entre no painel e clique em **Publicar** uma vez para criar os dados online.

As fotos enviadas pelo painel são comprimidas no navegador e guardadas no próprio Firestore, então não é preciso o Storage (que exige cartão).

## Estrutura (para estudar)

```
index.html          catálogo: só a "casca" (cabeçalho, gavetas, ícones SVG)
admin.html          painel: casca + ícones
css/base.css        cores da marca, fontes, botões, campos, efeitos da logo
css/loja.css        layout do catálogo (mobile first → tablet → desktop)
css/admin.css       layout do painel
js/dados.js         conteúdo inicial: produtos, categorias, frete, medidas, textos
js/regras.js        regras de negócio puras: preço com desconto, totais, frete por CEP,
                    tamanho pela cintura, montagem da mensagem do WhatsApp
js/armazenamento.js onde os dados vivem: modo demo (localStorage) ou Firebase,
                    rascunho x publicado, imagens
js/efeitos.js       animações da logo (canvas com partículas + CSS)
js/loja.js          tudo que o cliente vê e faz (rotas por #hash, sacola, checkout)
js/admin.js         painel: formulários ligados ao rascunho por data-c="caminho"
js/firebase-config.js  cole aqui a config do Firebase
firestore.rules     regras de segurança do banco
img/                fotos dos produtos e logo (fundo transparente)
```

Ideias para entender o código:

- **Fluxo de dados:** `armazenamento.ouvir('publicado', cb)` chama `cb` sempre que algo muda e `loja.js` redesenha. O painel grava com `salvarRascunho()` e `publicar()`.
- **Formulários genéricos do painel:** cada campo tem `data-c="produtos.0.preco"`. Um único listener lê o valor e grava nesse caminho do objeto (`definir()` em `admin.js`).
- **Responsivo:** o CSS é *mobile first*. As regras base são para celular e os `@media (min-width: …)` ajustam tablet (600–900px) e computador (1024px+).
- **Mensagem do WhatsApp:** `montarMensagem()` em `regras.js` monta o texto; `linkWhatsApp()` gera `https://wa.me/<número>?text=<texto codificado>`.

## Antes de divulgar o link

- [ ] Em *Dados da loja*: trocar o endereço provisório (Quadra 1103 Sul) e a latitude/longitude pelo endereço real, e o e-mail de teste do SAC. CNPJ e razão social são opcionais.
- [ ] Trocar a senha do painel (ou configurar o Firebase).
- [ ] Revisar preços, tamanhos e fotos dos produtos.
- [ ] Publicar o site (GitHub Pages, Netlify ou Vercel; é tudo estático).
