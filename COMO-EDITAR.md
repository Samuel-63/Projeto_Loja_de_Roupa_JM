# Como editar o catálogo JM (guia prático)

## Rotina de todo dia

1. **Abra** a pasta `jm-clothing` no VS Code.
2. **Baixe** as últimas mudanças: clique em **Sync Changes** na aba Source Control (`Ctrl+Shift+G`).
3. **Ligue o site no seu PC:** clique em **Go Live** na barra azul de baixo. O Chrome abre em `localhost:5500` e **recarrega sozinho** a cada arquivo salvo.
4. **Edite** os arquivos. O VS Code salva sozinho depois de menos de 1 segundo.
5. **Confira** se apareceu algum erro vermelho ou amarelo na linha (veja a seção "Quando algo não funciona").
6. **Envie para o ar:** `Ctrl+Shift+P` → **Tasks: Run Task** → **Enviar para o GitHub (atualiza o site)**. Escreva o que mudou e pronto: em cerca de 1 minuto o link já mostra a mudança.

## Onde mudar cada coisa

Quase tudo fica em **`js/dados.js`**. Use `Ctrl+F` para achar o texto.

| Quero mudar... | Arquivo | Procure por |
|---|---|---|
| Preço de um produto | `js/dados.js` | o nome do produto → `preco: 189.9` (use **ponto** nos centavos) |
| Desconto de um produto | `js/dados.js` | `descontoPct: 0` → ex.: `15` para 15% |
| Adicionar produto | `js/dados.js` | dentro de `produtos: [`, digite **`jm-produto`** + `Tab` |
| Esconder produto sem apagar | `js/dados.js` | `ativo: true` → `ativo: false` |
| Tamanhos de um produto | `js/dados.js` | `tamanhos: ['P', 'M', 'G', 'GG']` |
| Frase principal do topo | `js/dados.js` | `titulo: 'PRESENÇA SE VESTE.'` |
| Faixa vermelha de aviso | `js/dados.js` | `aviso:` |
| WhatsApp que recebe os pedidos | `js/dados.js` | `whatsapp:` (formato `55` + DDD + número) |
| Instagram, SAC, e-mail | `js/dados.js` | `instagram:`, `sac:` |
| Endereço e mapa da loja | `js/dados.js` | `endereco:` (`lat` e `lng` vêm do Google Maps) |
| Valor do frete por bairro | `js/dados.js` | `regioes:` (nova região: **`jm-frete`** + `Tab`) |
| Frete grátis acima de | `js/dados.js` | `gratisAcima:` |
| Cupons | `js/dados.js` | `cupons:` (novo: **`jm-cupom`** + `Tab`) |
| Promoção em toda a loja | `js/dados.js` | `geral: { ativo: false, pct: 10` |
| Tabela de medidas | `js/dados.js` | `medidas:` |
| Efeito da logo (Natal etc.) | `js/dados.js` | `efeito: 'natal'` → `nenhum`, `brilho`, `natal`, `anonovo`, `blackfriday`, `namorados`, `carnaval`, `pais` |
| Textos de trocas/privacidade | `js/dados.js` | `politicas:` |
| Cores da marca | `css/base.css` | `--vermelho: #C21F2F;` (clique no quadradinho de cor para escolher) |
| Tamanho da logo no topo | `css/loja.css` | `.barra .logo { height: 58px` |
| Layout do celular/computador | `css/loja.css` | os blocos `@media (min-width: ...)` são para telas maiores |

### Fotos

1. Coloque a foto (`.jpg` ou `.png`) na pasta **`img/`**, com nome sem espaço nem acento. Ex.: `camiseta-polo-branca.jpg`.
2. No produto, use `imagens: ['img/camiseta-polo-branca.jpg']`. Ao digitar `img/`, o VS Code sugere os arquivos.
3. Prefira fotos em pé, com até 1000 px de largura, para o site ficar leve.

### Importante: o painel e o `dados.js`

O `js/dados.js` é o **conteúdo inicial**. Quem já abriu o site no mesmo navegador pode estar vendo uma versão salva antes. Se uma mudança no `dados.js` não aparecer no **seu** navegador, abra o painel → **Descartar** ou limpe os dados do site: `F12` → **Application** → **Storage** → **Clear site data**.

Quando o Firebase estiver conectado, o conteúdo passa a vir de lá e as mudanças são feitas **pelo painel**, sem mexer no `dados.js`.

## Quando algo não funciona

**No editor (antes de rodar):**
- O **ESLint** analisa o JavaScript enquanto você digita, e o **Error Lens** escreve o erro **na própria linha**:
  - 🔴 vermelho = erro (vai quebrar). Ex.: `'precoo' is not defined` significa que o nome foi digitado errado.
  - 🟡 amarelo = aviso (provavelmente um engano). Ex.: variável criada e nunca usada.
- Para ver todos os erros de uma vez: `Ctrl+Shift+M` (painel **Problemas**), ou rode a tarefa **Verificar erros no código (ESLint)**.
- Erros comuns no `dados.js`:
  - esqueceu a **vírgula** no fim da linha;
  - usou **vírgula nos centavos** (`189,90` está errado; o certo é `189.9`);
  - abriu `'` e não fechou;
  - apagou um `}` ou `]`.

**No navegador (enquanto roda):**
- Aperte **F12** → aba **Console**. Erros aparecem em vermelho com o **arquivo e a linha** (clique para ver).
- Ou rode pelo VS Code com **F5** → "Catálogo (cliente)". Os erros aparecem no **Debug Console** e você pode clicar à esquerda do número da linha para criar um **ponto de parada**: o site pausa ali e você vê o valor de cada variável.

**Desfazer:**
- `Ctrl+Z` desfaz no arquivo.
- Errou e já salvou? Na aba Source Control, clique com o botão direito no arquivo → **Discard Changes**. Ele volta para a última versão enviada.
- Para ver o que mudou em cada envio: `Ctrl+Shift+P` → **Git Graph: View Git Graph**.

## Atalhos úteis

| Atalho | Faz |
|---|---|
| `Ctrl+P` | abrir arquivo pelo nome |
| `Ctrl+F` / `Ctrl+H` | procurar / procurar e substituir |
| `Ctrl+Shift+F` | procurar em todos os arquivos |
| `Shift+Alt+F` | arrumar a formatação do arquivo (Prettier) |
| `Ctrl+;` / `Ctrl+/` | comentar linha |
| `Alt+↑` / `Alt+↓` | mover linha |
| `Ctrl+D` | selecionar a próxima ocorrência igual |
| `F5` | abrir o site com depuração |
| `Ctrl+Shift+M` | lista de erros |

## Extensões instaladas

- **Live Server:** roda o site e recarrega ao salvar.
- **ESLint + Error Lens:** acham e mostram o erro na linha.
- **Prettier:** formata o código (`Shift+Alt+F`).
- **Auto Rename Tag:** ao renomear `<div>`, renomeia o `</div>`.
- **Color Highlight:** mostra a cor de `#C21F2F` no próprio código.
- **Path Intellisense:** sugere caminhos como `img/...`.
- **HTML CSS Support:** sugere as classes CSS do projeto no HTML.
- **Git Graph:** histórico visual das mudanças.

Em outro computador, ao abrir a pasta, o VS Code sugere instalar todas as extensões. Lá, rode também `npm install` uma vez para o ESLint funcionar.
