# Tércia: a página é o mostrador

Especificação aprovada. Cópia fiel das seções 2 a 6 e 10 do pedido original, com a mesma numeração. As etapas (seção 7) e o que depende da Dryelle (seção 9) estão em [progresso.md](progresso.md). As regras de trabalho e de Git (seções 1 e 8) estão resumidas em [CLAUDE.md](../CLAUDE.md). O "anexo" é [referencia/prototipo.html](../referencia/prototipo.html).

## 2. Objetivo e conceito

**O produto:** a página de lançamento de um relógio mecânico. O fundo tem a cor do mostrador, então a tela inteira é o relógio. A rolagem abre a caixa, separa o mecanismo em camadas e fecha tudo de novo. No fim, a pessoa escolhe a cor, reserva um número de uma série limitada e vê o número gravado na peça.

**O que torna o projeto diferente:** o mecanismo é calculado, não desenhado. As rodas têm número de dentes, se encaixam e movem os ponteiros. A hora na tela sai dessa conta.

**O que o projeto prova**
- 3D em tempo real com direção de arte, desempenho medido e alternativa para quem não pode usar.
- Um modelo de domínio testado, que alimenta a cena 3D, o desenho técnico e os textos.
- Reserva com disputa: duas pessoas nunca ficam com o mesmo número, mesmo clicando juntas.

**O nome:** tércia é a sexagésima parte de um segundo, a divisão que vem depois do minuto e do segundo. Use isso no texto final da página.

**Marca fictícia.** Diga isso no rodapé, no painel de reserva e na página da reserva. Não há venda nem pagamento.

**Projetos parecidos, para citar no README:** o artigo de Bartosz Ciechanowski (https://ciechanow.ski/mechanical-watch/) explica um relógio mecânico com modelos interativos. AURELLE (https://contra.com/p/el7veZMq-aurelle-luxury-e-commerce-with-3-d-product-experience) monta um relógio em 3D com a rolagem. Exploded Lens (https://github.com/wonjyou/exploded-lens) desmonta uma lente. O diferencial aqui é juntar a página de lançamento, um mecanismo que dá a hora de verdade e a reserva. Não copie código, texto nem imagem deles.

## 3. Design e experiência

**Referência:** o protótipo do anexo. A versão navegável fica em https://claude.ai/artifact/T6h6ScP4iyidofw5nbeR4X#tercia (link privado, só abre na minha conta; o anexo basta). Além das capturas pedidas na seção 1, guarde uma de cada momento da rolagem: 0%, 18%, 50%, 70% e 98% do trecho fixo.

**Conceito visual:** cor chapada, metal e tipografia larga. O relógio não tem moldura nem fundo próprio. A cor do mostrador e a da página são exatamente a mesma, sem diferença visível na borda.

| Mostrador | Fundo | Tinta (texto e pulseira) | Ponteiro dos segundos |
|---|---|---|---|
| Salmão | `#f2a08c` | `#33101a` | `#a80a3a` |
| Céu | `#8fbdf0` | `#0c1a3d` | `#b80c42` |
| Anis | `#d3d95c` | `#232607` | `#c40f46` |
| Giz | `#eeece6` | `#1b1b1f` | `#e0134f` |

O rosa do protótipo (`#e0134f`) tem contraste de só 2,3:1 no Salmão, por isso há um tom para cada fundo. Os quatro da tabela passam de 3:1.

**Materiais:** aço polido na caixa, aço fosco na coroa, latão nas rodas e no rotor, parafusos azuis, rubis nos eixos e couro na cor da tinta. Os valores estão no anexo.

**Tipografia:** só Saira, variando largura e peso. Hospede a fonte no projeto.
- Nome na abertura: largura 125%, peso 300, `clamp(70px, 14.4vw, 270px)`, espaçamento -0,065em.
- Títulos: largura 78%, peso 600, `clamp(36px, 4.6vw, 74px)`, entrelinha 0,94.
- Números da ficha: largura 112%, peso 300.
- Texto: 18 px, peso 400.

**Página, em ordem**

| Momento | Texto | O que o relógio faz |
|---|---|---|
| Abertura | **Tércia.** Relógio automático de 38 mm. Role para abrir a caixa. | Grande, à direita, inclinado, marcando a hora da pessoa |
| Mostrador | **O mostrador é a própria página.** Sem moldura e sem fundo. A cor que você vê é a do esmalte, e ela segue até a borda da tela. | Aproxima |
| Camadas | **Sete camadas em 9,4 milímetros.** As rodas estão ligadas dente a dente. Enquanto a do centro dá uma volta, a dos segundos dá sessenta. | Gira de lado e se separa, com o nome de cada camada |
| Balanço | **Oito batidas por segundo.** O balanço vai e volta quatro vezes por segundo. Cada ida e cada volta soltam meio dente da roda de escape, e é esse passo que o ponteiro dos segundos mostra. | Vira de costas e mostra balanço e rotor |
| Cores | **Escolha o seu mostrador.** R$ 9.800 e "Reservar um número". | Fecha, volta de frente e troca de cor |

Depois do trecho fixo:
- **Ficha:** 38 mm de diâmetro, 9,4 mm de altura, 70 horas de reserva de corda, 100 m de resistência à água.
- **O calibre:** desenho técnico do mecanismo em SVG, visto de cima, feito com os mesmos dados da cena. Ao passar o mouse, tocar ou focar uma roda, ela acende junto com as vizinhas e a legenda diz quantos dentes tem e quantas voltas dá por hora.
- **Reserva:** os 50 números da cor escolhida.
- **Rodapé:** a origem do nome, o aviso de marca fictícia e os créditos.

As sete camadas com etiqueta são vidro de safira, ponteiros, mostrador, engrenagens, balanço, platina e rotor.

**Movimento**
- A rolagem controla a cena, com um amortecimento leve. Rolar para trás desfaz tudo na mesma ordem. Não prenda nem altere a velocidade da rolagem.
- O momento principal é a separação das camadas. Capriche nele antes de qualquer outra animação.
- Na etapa das camadas, um controle muda a velocidade do tempo: 1×, 10× e 60×. "Voltar para a hora certa" leva os ponteiros de volta pelo caminho mais curto.
- A 60×, o olho não acompanha a roda de escape nem o balanço. Troque os dois por um disco borrado, em vez de deixar o movimento piscar.
- O rotor pende conforme o cursor. No celular, ele balança devagar. Não peça acesso ao sensor de movimento.
- "Pausar movimento" fica sempre ao alcance. Com `prefers-reduced-motion`, a página já começa pausada, com cinco poses fixas trocadas sem transição.
- Uma lista discreta com os cinco momentos permite pular direto para cada um, também pelo teclado.

**Defeitos do protótipo que você deve corrigir**
- O texto da abertura passa sobre a pulseira e a palavra "Relógio" some. Em 1280 px, o título "Escolha o seu mostrador" também encosta na pulseira.
- O botão "Reservar" do topo tem a cor da pulseira e desaparece quando fica sobre ela.
- Na etapa do balanço, a etiqueta "Rotor" fica escondida atrás do título. "Mostrador" e "Platina" caem sobre as alças da caixa. Etiqueta nunca pode cobrir texto, outra etiqueta nem peça.
- No celular, a pulseira não aparece e as alças ficam soltas no ar. A coroa sai da tela.
- As rodas não se encaixam: há vizinhas que se cruzam e vizinhas que giram para o mesmo lado, o que é impossível. A seção 4 traz o conjunto correto.
- O texto dizia "quatro batidas por segundo" e "142 peças". O certo são oito batidas, e não existem 142 peças no modelo. Não use número que o modelo não comprove.
- Os marcadores das horas são de aço e quase somem no mostrador, com contraste perto de 1,5:1. Dê a eles uma face ou um contorno na cor da tinta.
- A sombra está ligada no renderizador, mas nenhuma luz projeta sombra. Faça os ponteiros projetarem uma sombra suave no mostrador, sem mudar a cor do fundo.
- A cena faz 168 desenhos por quadro com a caixa aberta. Junte geometrias do mesmo material e use instâncias nos marcadores.
- "Reservar" só troca o texto do botão.

**Para não parecer template nem feito por IA, evite:**
- rótulos em caixa alta espaçada acima dos títulos, numeração 01/02/03 decorativa e uma palavra do título em outra cor;
- fileiras de cards iguais com a mesma borda e a mesma sombra, vidro fosco, gradiente roxo e brilho neon;
- emoji como ícone, seta em texto de botão, fonte monoespaçada em rótulo e frases de efeito vazias;
- elementos surgindo de baixo para cima em toda seção. O movimento responde a uma ação ou explica uma mudança.

**Responsividade:** desenhe de verdade para 360, 390, 768, 1024, 1280, 1440 e 1920 px. Nada pode alargar a página. Alvos de toque com pelo menos 44 px e campos com texto de 16 px ou mais.

## 4. Funcionalidades e regras

### O calibre
Um módulo puro, sem Three.js e sem DOM, com os dados do mecanismo e uma função que recebe o tempo em segundos e devolve o ângulo de cada eixo. A cena, o SVG e a legenda leem daqui. Nenhum ângulo é escrito à mão em outro lugar.

Unidades da cena, com a origem no centro do mostrador e o relógio visto de frente:

| Eixo | Posição (x, y) | Dentes da roda | Dentes do pinhão | Voltas por hora | Sentido visto de frente |
|---|---|---|---|---|---|
| Tambor | -0,4006, 0,6411 | 96 | não tem | 0,125 | Anti-horário |
| Centro | 0, 0 | 80 | 12 | 1 | Horário |
| Terceira | -0,4671, -0,5180 | 75 | 10 | 8 | Anti-horário |
| Segundos | 0, -0,92 | 84 | 10 | 60 | Horário |
| Escape | 0,3550, -0,6003 | 20 | 7 | 720 | Anti-horário |

- **Quem move quem:** a roda de cada linha engrena no pinhão da linha seguinte.
- **Módulos dos quatro pares, em ordem:** 0,014, 0,0155, 0,0145 e 0,0105. O raio primitivo é módulo × dentes ÷ 2, e a soma dos dois raios é a distância entre os eixos.
- **Níveis:** cada par fica em uma altura própria, porque rodas de pares diferentes se sobrepõem na vista de cima. O eixo de escape não pode atravessar o nível da roda do centro, que passa a 0,077 dele.
- **Ponteiros:** o dos minutos vai no eixo do centro e o dos segundos no eixo dos segundos, no submostrador. O das horas sai de dois pares: 12 dentes no centro movem 36, e um pinhão de 10 no mesmo eixo move 40, com módulos 0,012 e 0,01152.
- **Balanço:** em (0,62, -0,86), raio 0,5, quatro oscilações por segundo. São 28.800 batidas por hora. A cada batida, o escape avança meio dente (1/40 de volta) e o ponteiro dos segundos avança 0,75°. A âncora fica entre o escape e o balanço.
- **Encaixe dos dentes:** se a roda A está no ângulo `θA`, e `φ` é a direção de A para B, então `θB = φ + π − π/zB + (φ − θA) · zA/zB`. Os dois ângulos são medidos no centro de um dente. Use a fórmula uma vez, no tempo zero, para achar com que giro cada pinhão é montado no eixo.
- Conferi com um script as distâncias, as relações e o encaixe. Se algo não fechar, a causa provável está na sua implementação.

**Valores que os testes precisam provar**
- Depois de 3.600 s: tambor 0,125 volta, centro 1, terceira 8, segundos 60, escape 720 e ponteiro das horas 1/12, cada um no sentido da tabela.
- Em 70 horas, o tambor dá 8,75 voltas.
- Às 10:08:42,5: horas em 304,354°, minutos em 52,25° e segundos em 255°, a partir do 12.
- Para cada par, a distância entre os eixos é igual à soma dos raios, com diferença menor que 0,0002.
- Em mil instantes sorteados, o dente de uma roda sempre encontra o vão da outra.
- Vizinhas nunca giram no mesmo sentido.
- Meia-noite, meio-dia e mudança de horário de verão não fazem os ponteiros saltarem para o lugar errado.

### Cena 3D
- `three` puro, em um módulo isolado com uma interface pequena: `setProgress`, `setDial`, `setTime`, `setEngraving`, `setPaused`, `resize` e `dispose`. A página só chama essas funções.
- As poses de câmera, giro e separação ficam em uma tabela de quadros-chave por momento, separada para computador e celular. É uma função pura do progresso, com teste.
- As etiquetas são HTML posicionado por projeção. Uma função pura resolve colisões entre elas, os textos e a borda, com teste.
- Carregue o 3D depois da primeira pintura. Pare de desenhar quando a cena sai da tela, a aba fica escondida ou o movimento está pausado e nada mudou.
- Densidade de pixels limitada a 1,75. No máximo 70 desenhos por quadro com a caixa aberta.
- Trate a perda do contexto WebGL: mostre a imagem do momento e recupere sem recarregar.
- O protótipo usa three 0.169. Ao usar a versão atual, compare metal, vidro e exposição com a referência e ajuste as intensidades.

### Imagens prontas
Crie `npm run images`, que abre a cena com o Playwright e gera 20 imagens (5 momentos, 4 cores), em dois tamanhos e no formato de computador e de celular. Os ponteiros ficam em 10:08:42. Elas servem para:
- a primeira pintura, enquanto o 3D carrega, sem salto na troca;
- a versão sem 3D: sem WebGL, com economia de dados ou abaixo de 30 quadros por segundo nos primeiros segundos. A história, o calibre em SVG e a reserva continuam completos;
- a imagem de compartilhamento.

### Reserva da série numerada
São 4 cores com 50 números cada, 200 peças. Não há pagamento e nada de dado pessoal é pedido.

- **Escolher um número** segura a peça por 10 minutos, com contagem visível. "Confirmar reserva" garante o número.
- **Uma peça por visitante**, identificado por um cookie `httpOnly` aleatório. O banco guarda só o hash do cookie. Escolher outro número troca a reserva e solta o anterior na mesma transação.
- **A demonstração não pode esgotar:** a reserva confirmada vale 24 horas e depois o número volta. Conte isso à pessoa antes de ela confirmar.
- **Vencimento sem tarefa agendada:** quem lê ou reserva considera vencido tudo o que passou da hora. O relógio do servidor decide, nunca o do navegador.
- **Disputa:** a regra é garantida no banco, com transação, bloqueio da linha da peça e um índice único parcial sobre as reservas ativas. Verificar antes e gravar depois não basta.
- **Quem perde a disputa** vê a grade atualizada, o aviso "O 07 acabou de ser reservado" e o número livre mais próximo em destaque.
- A grade se atualiza a cada 15 segundos enquanto está visível.
- Limite de 10 tentativas em 10 minutos por endereço de rede. Guarde só um HMAC do endereço, apagado depois de 1 hora.
- **Página da reserva** (`/reserva/[codigo]`): a peça de costas, com "Salmão 07/50" gravado no rotor, a validade e "Cancelar reserva". O código é aleatório e não revela o número. Quem recebe o link vê a peça, mas só quem reservou pode cancelar. A página não aparece em busca.

**Valores que os testes precisam provar**
- 50 pedidos ao mesmo tempo para o mesmo número: 1 recebe 201 e 49 recebem 409. O banco fica com uma única reserva ativa.
- Aos 9 min 59 s o número ainda está preso. Aos 10 min 00 s, está livre.
- Confirmar depois do prazo responde 410 e não toma o número de quem o pegou nesse meio-tempo.
- Confirmar duas vezes, inclusive em paralelo, gera uma confirmação só.
- Trocar de número nunca deixa a pessoa com dois nem com nenhum, mesmo se o novo já estiver ocupado.
- Quem não tem o cookie recebe 404 ao tentar cancelar.
- Número 0, 51 ou cor inexistente responde 400.

## 5. Tecnologias

| Escolha | Por quê |
|---|---|
| Astro 7 | A página é quase toda estática. Ele entrega HTML pronto e manda ao navegador só o que é interativo. Também mostra uma ferramenta diferente dos meus projetos em Next.js |
| React 19, só no painel de reserva | É a única parte com estado de interface que justifica uma biblioteca |
| TypeScript 6.0 estrito | O 7.x ainda não é aceito por `typescript-eslint` |
| Three.js puro | Uma cena, controlada por progresso e tempo |
| SVG gerado do calibre | Desenho nítido, acessível e que funciona sem WebGL |
| PostgreSQL na Neon, com Drizzle e `pg` | A disputa por um número precisa de transação, bloqueio e índice único. O mesmo driver serve para o banco local, o da CI e o da Neon |
| Zod | Valida o que chega à API |
| CSS com variáveis | A troca de mostrador é uma troca de variáveis de cor |
| Vitest, Playwright e axe | Calibre, disputa, fluxo completo e acessibilidade |
| GitHub Actions e Vercel | Verificação a cada envio e publicação simples |

Conferi versões e compatibilidade em 31/12/2026. Confirme de novo ao instalar e fixe as versões exatas. No Astro, as rotas são estáticas por padrão. As da API e a da reserva precisam de `export const prerender = false` e do adaptador da Vercel.

**Não use** biblioteca de rolagem suave, GSAP, React Three Fiber nem kit de componentes. A cena depende de um único valor de progresso, e a rolagem do navegador basta.

## 6. Arquitetura e dados

```
src/domain/calibre/       eixos, dentes, ângulos por tempo e testes
src/domain/reservation/   prazos, transições e testes, com o relógio injetado
src/scene/                cena 3D, geometrias, materiais, poses e etiquetas
src/drawing/              desenho técnico em SVG
src/server/db/            esquema, migrações e dados iniciais
src/server/reservations/  transações, limite de tentativas e cookie
src/components/           partes da página
src/islands/              painel de reserva em React
src/pages/                página, reserva e rotas da API, só ligação
scripts/images.ts         gera as imagens prontas
```

`domain` não importa nada de `scene`, `server` nem `islands`. Uma regra de lint garante isso.

- `pieces`: cor e número, sem repetição.
- `reservations`: peça, código público, hash do cookie, situação, criada em, válida até e confirmada em. Índice único parcial na peça para as situações ativas.
- `attempts`: HMAC do endereço e horário.

Situações: `held` para `confirmed`, `expired` ou `canceled`; `confirmed` para `expired` ou `canceled`. Nenhuma outra.

Rotas: `GET /api/pieces?dial=`, `POST /api/reservations`, `POST /api/reservations/[codigo]/confirm` e `DELETE /api/reservations/[codigo]`. Erros com código estável e mensagem em português. As rotas que alteram dados conferem a origem do pedido.

## 10. Critérios de conclusão

**Funcionalidade**
- [ ] O relógio marca a hora local da pessoa, com diferença menor que 1 segundo, e continua certo depois de a aba ficar escondida por 10 minutos.
- [ ] De perto, nenhum dente atravessa outro, em 1×, 10× e 60×.
- [ ] A rolagem funciona para frente, para trás, rápida e aos saltos, sem texto preso na tela.
- [ ] Nenhuma etiqueta cobre texto, peça ou outra etiqueta nos sete tamanhos de tela pedidos na seção 3.
- [ ] A reserva completa funciona no endereço público, da escolha ao número gravado.
- [ ] O teste de disputa passa 20 vezes seguidas em um PostgreSQL de verdade.
- [ ] Sem WebGL, a pessoa entende o relógio, usa o desenho do calibre e reserva.
- [ ] Está claro que a marca é fictícia e que a reserva é uma demonstração.

**Desempenho**
- [ ] Lighthouse no celular, no endereço público: desempenho 85+, acessibilidade 100, boas práticas 95+ e SEO 100.
- [ ] A imagem do relógio aparece em até 2,5 s, e o 3D entra depois, sem salto nem piscada.
- [ ] 60 quadros por segundo em computador comum e pelo menos 30 em celular simples. Abaixo disso, a versão com imagens entra sozinha.
- [ ] No máximo 70 desenhos por quadro com a caixa aberta, com o número medido no relatório.

**Qualidade visual**
- [ ] Lado a lado com a referência, em 1280 e 390 px, a composição, as cores, as fontes e o ritmo são os mesmos, ou melhores por um motivo que você explicou.
- [ ] Todos os estados têm desenho próprio: vazio, carregando, erro, sucesso, foco, desativado, página não encontrada e erro do servidor.
- [ ] Ícone do site, título, descrição e imagem de compartilhamento próprios.

**Responsividade**
- [ ] Sem rolagem horizontal nem texto cortado em 360, 390, 768, 1024, 1280, 1440 e 1920 px, e com zoom de 200%.

**Acessibilidade (WCAG 2.2 AA)**
- [ ] Tudo funciona só com o teclado, com foco visível e ordem lógica.
- [ ] Zero violação do axe em todas as telas e estados principais.
- [ ] Textos com contraste de 4,5:1, e controles e gráficos com 3:1. Nenhuma informação depende só da cor.
- [ ] Mudanças importantes são anunciadas ao leitor de tela, e `prefers-reduced-motion` é respeitado.

**Código e testes**
- [ ] TypeScript em modo estrito, sem `any` sem justificativa, sem dependência ou código morto e sem aviso no console.
- [ ] Regras de negócio com pelo menos 90% de linhas cobertas, e os valores da seção 4 conferidos em teste.
- [ ] Playwright passa em Chromium, Firefox e WebKit, em tamanho de computador e de celular.
- [ ] GitHub Actions roda tipos, lint, testes e build a cada envio, e está verde.

**Entrega**
- [ ] No ar na Vercel, com o fluxo principal testado no endereço público.
- [ ] README com captura, link, o problema, as decisões técnicas e o que foi descartado, um diagrama simples, como rodar, como testar, limites conhecidos e projetos parecidos. Não diga que a ideia é inédita.
- [ ] Nenhum segredo no histórico do Git.

**Relatório final:** uma tabela com cada critério, a prova (comando, número ou captura) e o que ficou sem verificar. Só diga que está concluído se todos tiverem prova. O teste em celular real é meu: me passe um roteiro de 5 minutos.
