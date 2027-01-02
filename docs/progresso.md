# Progresso

Atualize este arquivo ao fim de cada etapa. Marque um item só depois de rodar a verificação. A especificação está em [especificacao.md](especificacao.md).

**Situação atual:** no ar em https://tercia-three.vercel.app. O teste em celular real foi feito pela Dryelle em 01/01/2027, sem problema. Versão marcada: `v1.0.0`.

## Portão de toda etapa

Uma etapa só termina com tudo isto:

- tipos, lint, testes e build sem erro;
- comparação visual com as capturas de `referencia/`;
- commits feitos, no mínimo os listados na etapa;
- este arquivo atualizado;
- branch unida à `main` com `--no-ff` e envio ao GitHub, depois que o repositório existir.

## Etapas

### 0. Preparação

- [x] Pasta conferida: estava vazia
- [x] `referencia/prototipo.html` gravado sem mudança
- [x] Protótipo aberto no Chrome e interações usadas, em 1280 × 900 e 390 × 800
- [x] Capturas dos cinco momentos, das quatro cores e da ficha
- [x] `docs/especificacao.md`, `docs/progresso.md` e `CLAUDE.md`
- [x] Plano aprovado em 31/12/2026
- [x] `chore: adiciona protótipo de referência e especificação`

### 1. Base do projeto

- [x] Astro, React, TypeScript estrito, lint, formatação, Vitest, Playwright e CI com PostgreSQL
- [x] Regra de lint: `domain` não importa de `scene`, `server` nem `islands`
- [x] `chore: cria projeto Astro com TypeScript estrito`
- [x] `test: configura Vitest e Playwright`
- [x] `ci: verifica tipos, lint, testes e build`
- [x] CI verde no GitHub, em 01/01/2027

### 2. Calibre

- [x] Só o domínio, com todos os valores da seção 4 em teste, antes de qualquer desenho
- [x] `feat: modela eixos e relações do calibre`
- [x] `feat: calcula ângulos a partir da hora`
- [x] `test: garante encaixe dos dentes em qualquer instante`

### 3. Relógio fechado

- [x] Caixa, mostrador, ponteiros, pulseira, coroa e materiais
- [x] Portão extra: comparação com a referência nas quatro cores, no computador e no celular
- [x] `feat: cria caixa, mostrador e pulseira`
- [x] `feat: move ponteiros pelo calibre`
- [x] `feat: projeta sombra dos ponteiros no mostrador`
- Comparações em `docs/comparacoes/etapa-3-*.png`: referência à esquerda, projeto à direita.

### 4. Mecanismo

- [x] Rodas, pinhões, âncora, balanço, platina e rotor, com a separação das camadas
- [x] Portão extra: mostrar de perto dois pares engrenados, em três instantes
- [x] `feat: gera rodas dentadas a partir do calibre`
- [x] `feat: monta balanço, platina e rotor`
- [x] `feat: separa o mecanismo em camadas`
- [x] `perf: junta geometrias do mesmo material`
- Pares de perto em `docs/comparacoes/etapa-4-engrenagens.png` e camadas lado a lado com a referência em `etapa-4-camadas.png`.

### 5. História da página

- [x] Poses, textos, etiquetas, lista de momentos, velocidade do tempo, pausa e celular
- [x] `feat: conduz a cena pela rolagem`
- [x] `feat: posiciona etiquetas sem colisão`
- [x] `feat: controla a velocidade do tempo`
- [x] `feat: adapta a história ao celular`
- [x] `fix(a11y): permite pausar e pular entre momentos`

- Os cinco momentos lado a lado com a referência em `docs/comparacoes/etapa-5-*.png`.

### 6. Cores, ficha e calibre em SVG

- [x] `feat: troca a cor do mostrador e da página`
- [x] `feat: desenha o calibre em SVG`
- [x] `feat: mostra dentes e voltas de cada roda`
- Cores e ficha lado a lado com a referência em `docs/comparacoes/etapa-6-computador.png`.

### 7. Imagens e versão sem 3D

- [x] `feat: gera imagens de cada momento`
- [x] `feat: conta a história sem WebGL`
- [x] `perf: troca para imagens em aparelho lento`
- São 80 arquivos: 5 momentos, 4 cores, deitada e em pé, em duas larguras. `npm run images` gera todos em cerca de 45 s e precisa rodar de novo quando a cena, as poses ou as cores mudarem.
- Imagem e cena lado a lado em `docs/comparacoes/etapa-7-imagem-e-cena.png`. Na abertura, o desvio medido entre as duas é de no máximo 1 px.
- `?cena=3d` e `?cena=imagens` forçam cada versão, para conferir e testar.

### 8. Reserva no servidor

- [x] Esquema, migrações, API e prova de disputa em um PostgreSQL de verdade, não em simulação
- [x] `feat: adiciona esquema e peças numeradas`
- [x] `feat: segura número por dez minutos`
- [x] `test: prova que só uma pessoa leva o número`
- [x] `feat: confirma, troca e cancela reserva`
- [x] `feat: limita tentativas por endereço`
- O adaptador da Vercel não serve o site fora dela. Nesta máquina e no CI quem serve é o do Node, que precisa de `localhost` em `security.allowedDomains` para a conferência da origem funcionar.
- O `esbuild` antigo do `drizzle-kit` é trocado pelo atual em `overrides`: tinha falha conhecida, e o caminho aninhado passava do limite do Windows nesta pasta.

Medido em 31/12/2026, no PostgreSQL 18 do Docker:

- Disputa com 50 pedidos ao mesmo tempo: 1 recebe 201, 49 recebem 409 e sobra uma reserva ativa. Passou 20 vezes seguidas, e também por HTTP sobre o build.
- Tirar o bloqueio da peça, do visitante ou do endereço faz o teste correspondente falhar.
- 234 testes de unidade, 30 testes no banco, 99,74% das linhas do domínio cobertas.
- Playwright verde nos três navegadores. Com 8 GB de memória e o Docker aberto, os três juntos esgotam a máquina e testes corretos passam do tempo. Rode um navegador por vez. No WebKit, o teste das sete telas estourou os 3 minutos na rodada completa e passou em 41 s sozinho.

### 9. Reserva na página

- [x] Grade de números, contagem, conflito e página com a gravação
- [x] `feat: cria painel com os cinquenta números`
- [x] `feat: trata número perdido na disputa`
- [x] `feat: grava o número no rotor`
- [x] `test: cobre reserva do início ao fim`

- Painel, página da peça no computador e no celular em `docs/comparacoes/etapa-9-reserva.png`. A gravação do SVG e a do 3D saem no mesmo lugar.
- Playwright no Chromium: 83 de 83. WebKit e Firefox passaram com todos os testes, com a reserva, a história e as telas repetidas depois das correções.
- Os testes de navegador usam o banco `tercia_e2e`, criado sozinho. Cada teste tem peças e endereço de rede próprios.
- O teste do início ao fim achou um defeito real no Firefox: o clique em "Cancelar reserva" se perdia se viesse antes do script. O botão agora nasce desativado.

### 10. Refinamento

- [x] Todos os estados, acessibilidade, desempenho, imagem de compartilhamento e revisão de textos
- [x] Revisão crítica do visual, com antes e depois em `docs/comparacoes/etapa-10-*.png`
- [x] `fix(a11y): mantém a região de avisos na página quando vazia`, feito ainda na etapa 9
- [x] `perf: monta a cena em partes e dispensa o 3D sem placa de vídeo`
- [x] `perf: oferece imagem de 700 px ao celular`
- [x] `feat: adiciona imagem de compartilhamento`
- [x] `feat: cria página de erro do servidor`

Medido em 31/12/2026, nesta máquina, sobre o build:

- Lighthouse de celular, sem placa de vídeo: desempenho 98 e 99 em duas rodadas (antes, 65), acessibilidade, boas práticas e SEO 100. A imagem do relógio aparece em 2,3 s.
- Com placa de vídeo, a cena em 3D entra no mesmo teste e bloqueia a página: desempenho 68 na medição feita antes da imagem de 700 px. Com o processador 4 vezes mais lento, a maior tarefa seguida é de 0,4 s.
- 60 quadros por segundo na abertura e com a caixa aberta, em 1280 × 900.
- A troca de número tinha um defeito real: uma atualização da grade pedida no meio de uma ação chegava depois dela com dados velhos. Corrigido, com teste que força essa ordem.
- Em tela estreita, a legenda do calibre empurrava a tabela 25 px. Corrigido, com teste em cinco larguras.
- Playwright: Chromium 97 de 97 no código final. No WebKit (95 testes) e no Firefox (95), a rodada completa teve 2 e 6 falhas. Três no Firefox vieram de o computador ter dormido. As outras foram corrigidas, no código ou no teste. Todas passaram na repetição, junto com os arquivos de história, calibre e imagens.

### 11. Publicação

- [x] README com GIF da caixa abrindo e o desenho do calibre, com o link do site
- [x] Deploy e reserva de teste no endereço público
- [x] Relatório final: cada critério, a prova e o que ficou sem verificar
- [x] Roteiro de 5 minutos para o teste em celular real, em `docs/roteiro-celular.md`
- [x] `docs: escreve README com decisões e limites`
- [x] `chore: prepara versão 1.0.0`
- [x] Marca `v1.0.0`, depois do teste em celular

## Depende da Dryelle

- [x] Ok do plano
- [x] Testar o site nesta máquina e dar o ok para o GitHub, em 01/01/2027
- [x] Repositório público no GitHub: https://github.com/dryelleebelin/tercia
- [x] Docker aberto, na etapa 8
- [x] Banco na Neon e projeto na Vercel, na etapa 11
- [x] Teste em um celular real, na etapa 11, feito em 01/01/2027. Modelo e navegador não anotados

## Fora do escopo

Pagamento, cadastro, envio de e-mail, painel administrativo, versão em inglês e realidade aumentada.

Extra, só se todos os critérios passarem e ela aprovar: tique-taque sincronizado com o balanço, desligado por padrão.

## Conferido na preparação (31/12/2026)

**Calibre.** Um script conferiu a tabela da seção 4: as quatro distâncias batem com a soma dos raios (maior diferença: 0,000031), as voltas por hora e os sentidos fecham, os ângulos de 10:08:42,5 são os esperados e o encaixe se mantém em mil instantes sorteados. Isso não substitui os testes da etapa 2.

**Protótipo.** 168 a 170 desenhos por quadro no trecho das camadas, sem erro no console e sem rolagem horizontal nos dois tamanhos.

**Versões no npm.** Astro 7.5.5, @astrojs/react 7.1.11, @astrojs/vercel 12.0.3, React 19.3.1, TypeScript 6.0.3, typescript-eslint 8.79.0 (aceita TypeScript abaixo de 6.1), ESLint 10.17.0, three 0.188.0, drizzle-orm 0.45.4, pg 8.23.1, Zod 4.6.7, Vitest 5.1.2, Playwright 1.66.1. Máquina: Node 24.19.0.

## Pontos de atenção

- **Cor do mostrador:** ele é um recorte transparente no canvas e mostra o fundo da própria página. A igualdade é por construção, e um teste confere o pixel nos três navegadores.
- **Luz do aço:** testei uma iluminação de estúdio própria e descartei, porque o aço perdia as transições da referência. Ficou o `RoomEnvironment`, como no protótipo.
- **3D sem placa de vídeo no CI:** os testes usam `fixDate`, e não `page.clock`, que troca o `requestAnimationFrame` por um temporizador e enche a fila de quadros. O Firefox roda com `xvfb-run`, porque sem tela ele recusa o WebGL no Linux. Vai um teste por vez, porque duas cenas disputam o processador.
- **Avisos no console do Firefox:** dois, ambos de dentro do three 0.188 (níveis do cubo de ambiente e filtro da sombra). São avisos do navegador sobre desempenho, sem efeito na imagem. O teste libera só essas duas mensagens. Conferir ao atualizar o three.
- **Sem placa de vídeo:** quando quem desenha é o processador, a página fica nas imagens e nem baixa a cena. Os testes da cena usam `?cena=3d`.
- **Tempo para abrir a cena:** cerca de 0,5 s com placa de vídeo e 2,5 s por software, medidos nesta máquina.
- **Desenhos por quadro:** 19 com a caixa fechada e 44 com ela aberta, já com o mapa de sombra. O protótipo faz 168. O limite de 70 está em `src/scene/watch.test.ts`.
- **Separação das camadas:** a caixa corre para trás na vista de frente e para a frente na vista de costas. No protótipo ela encobria metade das rodas e o balanço.
- **Etiqueta "Ponteiros" de costas:** some no momento do balanço, porque o mostrador encobre os ponteiros nessa vista. As outras seis ficam.
- **Tela baixa e larga** (celular deitado ou zoom de 200%): tem poses próprias, com o relógio ao lado do texto.
- **Borrão do escape e do balanço:** entra a partir de 5×, e não só a 60×. A 10×, o balanço já faria 40 idas e voltas por segundo e piscaria.
- **Desenho do calibre:** além das cinco rodas da tabela, mostra a minutaria e a roda das horas, que movem o ponteiro das horas. A tabela ao lado traz os dados mesmo sem JavaScript.
- **Dentes:** perfil cicloidal, com cruzamento de contornos testado em 400 instantes por par. O escape e a âncora também têm teste, ao longo de duas batidas.
- **Firefox do Playwright nesta máquina:** a instalação compartilhada (`ms-playwright/firefox-1589`) não abre. `firefox.exe` e `mozglue.dll` foram alterados em 30/12/2026, fora deste projeto. Uma cópia limpa, em outra pasta apontada por `PLAYWRIGHT_BROWSERS_PATH`, funciona. Para consertar a compartilhada: `npx playwright install --force firefox`.
- **`npm audit`:** os avisos que restam estão em dependências do Astro (`svgo`) e do adaptador da Vercel. Elas só rodam na instalação e no build, sobre arquivos do projeto. A correção automática voltaria os dois para versões antigas.
- **Defeitos do protótipo fora da lista da seção 3:** na etapa das camadas, em 1280 px, o título passa sobre o aro e o vidro. E o vidro clareia o mostrador: no Salmão, a página é `242,160,140` e o mostrador sai `242,163,143`. A especificação pede cores exatamente iguais.
- **Eixo de escape e balanço:** o eixo fica a 0,371 do centro do balanço, cujo raio é 0,5. Ele também não pode atravessar o nível do balanço, além do nível da roda do centro.
- **Raio da roda de escape:** definido em 0,18, com a âncora a 0,211 do escape e 0,160 do balanço. Os níveis de cada par estão em `src/domain/calibre/calibre.ts`.
- **Altura de 9,4 mm:** medida nas geometrias, do topo do vidro ao fundo do rotor, em `src/scene/layers.test.ts`.
- **Teste de disputa e limite de tentativas:** 50 pedidos do mesmo endereço cairiam no limite de 10. O teste usa 50 visitantes em 50 endereços, e o limite tem teste próprio.
- **Apagar o HMAC depois de 1 hora:** sem tarefa agendada, a limpeza acontece em toda leitura ou reserva. Sem nenhum acesso, o registro fica até o próximo. Registrar no README como limite conhecido.

## Critérios de conclusão

A prova de cada um está em [relatorio.md](relatorio.md). Os três em aberto estão provados só em parte.

### Funcionalidade

- [x] O relógio marca a hora local da pessoa, com diferença menor que 1 segundo, e continua certo depois de a aba ficar escondida por 10 minutos.
- [x] De perto, nenhum dente atravessa outro, em 1×, 10× e 60×.
- [x] A rolagem funciona para frente, para trás, rápida e aos saltos, sem texto preso na tela.
- [x] Nenhuma etiqueta cobre texto, peça ou outra etiqueta nos sete tamanhos de tela pedidos na seção 3.
- [x] A reserva completa funciona no endereço público, da escolha ao número gravado.
- [x] O teste de disputa passa 20 vezes seguidas em um PostgreSQL de verdade.
- [x] Sem WebGL, a pessoa entende o relógio, usa o desenho do calibre e reserva.
- [x] Está claro que a marca é fictícia e que a reserva é uma demonstração.

### Desempenho

- [ ] Lighthouse no celular, no endereço público: desempenho 85+, acessibilidade 100, boas práticas 95+ e SEO 100.
- [x] A imagem do relógio aparece em até 2,5 s, e o 3D entra depois, sem salto nem piscada.
- [ ] 60 quadros por segundo em computador comum e pelo menos 30 em celular simples. Abaixo disso, a versão com imagens entra sozinha.
- [x] No máximo 70 desenhos por quadro com a caixa aberta, com o número medido no relatório.

### Qualidade visual

- [x] Lado a lado com a referência, em 1280 e 390 px, a composição, as cores, as fontes e o ritmo são os mesmos, ou melhores por um motivo que você explicou.
- [x] Todos os estados têm desenho próprio: vazio, carregando, erro, sucesso, foco, desativado, página não encontrada e erro do servidor.
- [x] Ícone do site, título, descrição e imagem de compartilhamento próprios.

### Responsividade

- [x] Sem rolagem horizontal nem texto cortado em 360, 390, 768, 1024, 1280, 1440 e 1920 px, e com zoom de 200%.

### Acessibilidade (WCAG 2.2 AA)

- [x] Tudo funciona só com o teclado, com foco visível e ordem lógica.
- [x] Zero violação do axe em todas as telas e estados principais.
- [x] Textos com contraste de 4,5:1, e controles e gráficos com 3:1. Nenhuma informação depende só da cor.
- [ ] Mudanças importantes são anunciadas ao leitor de tela, e `prefers-reduced-motion` é respeitado.

### Código e testes

- [x] TypeScript em modo estrito, sem `any` sem justificativa, sem dependência ou código morto e sem aviso no console.
- [x] Regras de negócio com pelo menos 90% de linhas cobertas, e os valores da seção 4 conferidos em teste.
- [x] Playwright passa em Chromium, Firefox e WebKit, em tamanho de computador e de celular.
- [x] GitHub Actions roda tipos, lint, testes e build a cada envio, e está verde.

### Entrega

- [x] No ar na Vercel, com o fluxo principal testado no endereço público.
- [x] README com captura, link, o problema, as decisões técnicas e o que foi descartado, um diagrama simples, como rodar, como testar, limites conhecidos e projetos parecidos. Não diga que a ideia é inédita.
- [x] Nenhum segredo no histórico do Git.

**Relatório final:** uma tabela com cada critério, a prova (comando, número ou captura) e o que ficou sem verificar. Só diga que está concluído se todos tiverem prova. O teste em celular real é meu: me passe um roteiro de 5 minutos.
