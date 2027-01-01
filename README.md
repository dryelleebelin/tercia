# Tércia

Página de lançamento de um relógio mecânico fictício. O fundo tem a cor do mostrador, então a tela inteira é o relógio. A rolagem abre a caixa, separa o mecanismo em camadas e fecha tudo de novo. No fim, a pessoa escolhe a cor e reserva um número de uma série limitada.

**No ar:** https://tercia-three.vercel.app

![A caixa do relógio abrindo com a rolagem](docs/readme/caixa-abrindo.gif)

**A marca é fictícia e a reserva é uma demonstração.** Não há venda, pagamento nem pedido de dados pessoais.

## O problema

Páginas de relógio costumam mostrar engrenagens que são só enfeite. Aqui o mecanismo é calculado: cada roda tem número de dentes, engrena na seguinte e move os ponteiros. A hora na tela sai dessa conta.

A reserva traz o outro problema: duas pessoas que clicam no mesmo número ao mesmo tempo nunca podem ficar com ele.

![O desenho técnico do calibre, gerado dos mesmos dados da cena](docs/readme/calibre.png)

## Como funciona

```mermaid
flowchart LR
  calibre["src/domain/calibre<br/>dentes, eixos e ângulos"] --> cena["src/scene<br/>cena 3D"]
  calibre --> desenho["src/drawing<br/>desenho em SVG"]
  cena --> imagens["npm run images<br/>imagens prontas"]
  cena --> pagina["página em Astro"]
  desenho --> pagina
  imagens --> pagina
  pagina --> painel["src/islands<br/>painel em React"]
  painel --> api["src/pages/api"]
  api --> regras["src/domain/reservation<br/>prazos e situações"]
  api --> banco[("PostgreSQL")]
```

`src/domain` não conhece a cena, o servidor nem a interface. Uma regra de lint garante isso.

## Decisões técnicas

- **Um só modelo para tudo.** A cena, o SVG e a tabela leem os ângulos e os dentes do mesmo módulo. Os testes conferem o encaixe em mil instantes sorteados e o cruzamento dos contornos dos dentes.
- **A disputa é resolvida no banco.** A transação bloqueia a linha da peça, e um índice único parcial impede duas reservas ativas do mesmo número. O teste faz 50 pedidos ao mesmo tempo em um PostgreSQL de verdade: um leva, 49 recebem 409.
- **Vencimento sem tarefa agendada.** Quem lê ou reserva considera vencido o que passou da hora, sempre pelo relógio do servidor.
- **A página não espera o 3D.** A primeira pintura é uma imagem gerada da própria cena, na mesma posição. O 3D entra por cima depois.
- **Alternativa completa sem 3D.** Sem WebGL, sem placa de vídeo, com economia de dados ou abaixo de 30 quadros por segundo, as imagens contam a mesma história. O desenho do calibre e a reserva continuam.
- **O mostrador é um recorte transparente.** Ele mostra o fundo da página, por isso as duas cores são idênticas por construção.
- **Menos desenhos por quadro.** Peças do mesmo material viram uma só geometria: são 44 desenhos por quadro com a caixa aberta.

### O que foi descartado

- **GSAP, rolagem suave e React Three Fiber:** a cena depende de um único valor de progresso, e a rolagem do navegador basta.
- **Verificar se o número está livre antes de gravar:** entre as duas operações cabe outra pessoa.
- **Iluminação de estúdio própria:** o aço perdia as transições de claro e escuro. Ficou o ambiente padrão do Three.js.

## Como rodar

Precisa de Node 22.23.4 ou mais novo e de Docker.

```sh
npm ci
cp .env.example .env
docker compose up -d --wait
npm run db:migrate
npm run dev
```

No `.env`, use `postgresql://tercia:tercia@localhost:5433/tercia` para o banco local e um texto aleatório de pelo menos 32 caracteres em `ADDRESS_HMAC_KEY`.

## Como testar

| Comando | O que confere |
|---|---|
| `npm run test:coverage` | Calibre, poses, etiquetas e regras da reserva |
| `npm run test:db` | Transações e disputa, em um PostgreSQL de verdade |
| `npm run build` e `npm run test:e2e` | A página em Chromium, Firefox e WebKit, com axe |
| `npm run typecheck` e `npm run lint` | Tipos e regras de código |

Os testes de banco e de navegador precisam do Docker aberto. Na primeira vez, instale os navegadores com `npx playwright install`.

`npm run images` gera de novo as imagens prontas, depois de mudar a cena, as poses ou as cores.

O passo a passo para pôr no ar está em [docs/publicacao.md](docs/publicacao.md).

## Limites conhecidos

- O endereço de rede é guardado só como HMAC e apagado depois de 1 hora. A limpeza acontece quando alguém lê ou reserva: sem nenhum acesso, o registro fica até o próximo.
- Uma peça por visitante vale por navegador. Quem apaga o cookie ou troca de navegador pode reservar outra.
- A reserva confirmada vale 24 horas e depois o número volta, para a demonstração não esgotar.
- No Lighthouse de celular, o site no ar tira 100 nas quatro notas quando o aparelho não tem placa de vídeo, porque a página fica nas imagens. Com placa, o 3D entra durante a medição: desempenho 75 e 86 em duas rodadas.
- O Firefox mostra dois avisos de desempenho no console, vindos do Three.js 0.188. Eles não mudam a imagem.

## Projetos parecidos

- [Mechanical Watch](https://ciechanow.ski/mechanical-watch/), de Bartosz Ciechanowski, explica um relógio mecânico com modelos interativos.
- [AURELLE](https://contra.com/p/el7veZMq-aurelle-luxury-e-commerce-with-3-d-product-experience) monta um relógio em 3D com a rolagem.
- [Exploded Lens](https://github.com/wonjyou/exploded-lens) desmonta uma lente.

Este projeto junta a página de lançamento, um mecanismo que dá a hora e a reserva com disputa. Nenhum código, texto ou imagem deles foi usado.

## Créditos

Fonte [Saira](https://fonts.google.com/specimen/Saira), da Omnibus-Type. Cena feita com [Three.js](https://threejs.org).
