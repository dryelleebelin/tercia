# Relatório final

Medido em 31/12/2026 e 01/01/2027, em um notebook com i5-1235U e 8 GB de memória, sobre o resultado do `build`. A coluna "Situação" só diz **Provado** quando a verificação foi rodada.

## Funcionalidade

| Critério | Prova | Situação |
|---|---|---|
| Hora local com menos de 1 s de diferença, certa depois de 10 min com a aba escondida | `src/domain/calibre`: ângulos de 10:08:42,5, virada do dia e horário de verão. `watch.spec.ts`: o ponteiro volta na hora certa. O teste adianta o relógio em 10 minutos, não espera de verdade | Provado |
| Nenhum dente atravessa outro em 1×, 10× e 60× | Encaixe em mil instantes sorteados por par e cruzamento de contornos. Os ângulos dependem só da hora, não da velocidade. De perto em `comparacoes/etapa-4-engrenagens.png` | Provado |
| Rolagem para frente, para trás, rápida e aos saltos, sem texto preso | `story.spec.ts`: a rolagem vai, volta e salta | Provado |
| Etiqueta não cobre texto, peça nem outra etiqueta nos sete tamanhos | `story.spec.ts`, um teste por tamanho | Provado |
| Reserva completa no endereço público | Em https://tercia-three.vercel.app, com dois visitantes: segurar o Giz 07, a outra pessoa perder a disputa e ser avisada, confirmar, ver a gravação e cancelar. Quem só tem o link vê a peça e recebe 404 ao cancelar. A 11ª tentativa em 10 minutos recebe 429, mesmo com o endereço de rede falsificado no pedido | Provado |
| Disputa passa 20 vezes seguidas em PostgreSQL de verdade | 20 de 20, com 50 pedidos ao mesmo tempo: um 201, 49 recebem 409 | Provado |
| Sem WebGL, a pessoa entende, usa o calibre e reserva | `stills.spec.ts`. Os testes da reserva rodam na versão com imagens | Provado |
| Claro que a marca é fictícia e a reserva é demonstração | Texto no rodapé, no painel e na página da peça | Provado |

## Desempenho

| Critério | Prova | Situação |
|---|---|---|
| Lighthouse de celular no endereço público | Sem placa de vídeo: 100 nas quatro notas, em três rodadas seguidas. Com placa, o 3D entra na medição: desempenho 75 e 86, boas práticas 96, acessibilidade e SEO 100 | Provado na versão com imagens. Com o 3D, o desempenho ficou abaixo de 85 em uma das duas rodadas |
| Imagem em até 2,5 s e 3D sem salto | 1,6 s no Lighthouse de celular, no endereço público. `stills.spec.ts`: a cena entra sem salto | Provado |
| 60 quadros por segundo em computador e 30 em celular simples | 60 nesta máquina, na abertura e nas camadas. A troca para imagens abaixo de 30 tem teste. Em celular real, a Dryelle seguiu o roteiro em 01/01/2027 e a rolagem não engasgou, mas a taxa de quadros não foi medida | Provado no computador. No celular, só pelo uso |
| Até 70 desenhos por quadro com a caixa aberta | 44, com a sombra. O protótipo faz 168. Limite em `watch.test.ts` | Provado |

## Visual, responsividade e acessibilidade

| Critério | Prova | Situação |
|---|---|---|
| Lado a lado com a referência | `comparacoes/etapa-10-computador.png` e `etapa-10-celular.png` | Provado |
| Todos os estados com desenho próprio | `reservation.spec.ts` e `pages.spec.ts`, com axe em cada estado | Provado |
| Ícone, título, descrição e imagem de compartilhamento | `pages.spec.ts` | Provado |
| Sem rolagem horizontal, nos sete tamanhos e com zoom de 200% | `home.spec.ts` e `reservation.spec.ts`. O zoom é simulado por uma tela com metade do tamanho | Provado |
| Tudo pelo teclado, com foco visível | Testes de teclado em momentos, cores, calibre e reserva | Provado |
| Zero violação do axe | Quatro cores, estados da reserva e páginas de aviso | Provado |
| Contraste | Regra de contraste do axe nos textos. As cores dos ponteiros passam de 3:1 | Provado |
| Avisos ao leitor de tela e movimento reduzido | Regiões de aviso no painel e testes de movimento reduzido. Não foi ouvido em um leitor de tela | Provado em parte |

## Código e entrega

| Critério | Prova | Situação |
|---|---|---|
| Tipos estritos, sem sobra e sem aviso no console | `typecheck` e `lint` sem erro nem aviso, sem `any`. O Firefox mostra dois avisos vindos de dentro do Three.js 0.188 | Provado, com essa exceção |
| 90% de linhas nas regras de negócio | 99,74%, com 262 testes de unidade e 32 no banco | Provado |
| Playwright nos três navegadores | No GitHub, Chromium, Firefox e WebKit: 53 testes no computador e 44 no celular em cada um, sem segunda tentativa. O Firefox, que era instável, passou mais três rodadas em cada tamanho | Provado |
| GitHub Actions verde | [Verificação](https://github.com/dryelleebelin/tercia/actions/workflows/ci.yml): formato, tipos, lint, testes, build e os três navegadores | Provado |
| No ar na Vercel | https://tercia-three.vercel.app, com o fluxo principal testado em 01/01/2027 | Provado |
| README completo | [README.md](../README.md) | Provado |
| Nenhum segredo no histórico | Busca no histórico inteiro por chaves e senhas: só as do banco local, que valem apenas nesta máquina e no CI | Provado |

## O que falta

- **Quadros por segundo em celular:** a Dryelle fez o [roteiro de 5 minutos](roteiro-celular.md) em um celular real, em 01/01/2027, e informou que deu tudo certo. O roteiro não mede a taxa de quadros, e o modelo e o navegador não foram anotados.
- **Desempenho com o 3D no Lighthouse:** a montagem da cena ocupa o processador, que o teste deixa 4 vezes mais lento. A nota variou de 75 a 86.
- **Leitor de tela:** os avisos existem e o axe não aponta falha, mas ninguém ouviu a página em um leitor de tela.

A publicação seguiu este [passo a passo](publicacao.md).
