# Tércia

Página de lançamento de um relógio mecânico fictício, com mecanismo calculado, cena 3D e reserva de números de uma série limitada.

**Ao começar uma sessão nova ou depois de resumir a conversa, leia `docs/especificacao.md` e `docs/progresso.md` antes de qualquer outra coisa.** O primeiro diz o que construir. O segundo diz onde o trabalho parou.

## Comandos

- `npm run dev`: servidor de desenvolvimento
- `npm run build` e `npm run preview`: gera o site e serve o resultado
- `npm run typecheck`, `npm run lint`, `npm run format`: tipos, lint e formatação
- `npm test` e `npm run test:coverage`: testes de unidade, com cobertura mínima de 90% em `src/domain`
- `npm run test:e2e`: Playwright nos três navegadores, sobre o último `build`. Para um só: `npm run test:e2e -- --project=chromium`
- `npm run images`: gera de novo as imagens prontas, depois de mudar a cena, as poses ou as cores
- `docker compose up -d --wait`: PostgreSQL local na porta 5433 (ainda não rodado aqui, o Docker estava fechado)
- `npm run test:db`: testes da reserva em um PostgreSQL de verdade, em um banco descartável
- `npm run db:generate` e `npm run db:migrate`: cria e aplica migrações

O portão roda, nesta ordem: `format:check`, `lint`, `typecheck`, `test:coverage`, `test:db`, `build` e `test:e2e`.

## Condução

- A especificação está aprovada. Não reabra decisões nem proponha outra direção visual.
- Siga as etapas em ordem, sem pular nem juntar. Cada uma termina no portão descrito em `docs/progresso.md`.
- Pare e pergunte antes de criar conta, gastar dinheiro, enviar ao GitHub pela primeira vez, colocar no ar ou mudar o escopo.
- Consulte a documentação da versão instalada antes de usar uma biblioteca.
- Em regra de negócio, o teste vem primeiro. Nunca apague, pule ou enfraqueça um teste para o portão passar.
- Só diga que funciona o que foi rodado. Se não testou, diga.
- Nada de "em breve", botão sem função, `TODO` esquecido ou dado inventado mostrado como real.

## Código

- Interface, documentação e commits em português do Brasil. Nomes no código em inglês.
- `src/domain` não importa de `scene`, `server` nem `islands`.
- Todo ângulo do mecanismo vem de `src/domain/calibre`. Nenhum é escrito à mão em outro lugar.
- Não use GSAP, React Three Fiber, rolagem suave nem kit de componentes.
- `referencia/prototipo.html` é referência visual. Não altere o arquivo nem copie a estrutura do código dele.

## Git

- Identidade já configurada na máquina, sem alterar. O `gh` não está instalado: o envio é com `git push`.
- Uma branch curta por etapa (`feat/...`, `chore/...`, `docs/...`), unida à `main` com `--no-ff` depois do portão.
- Conventional Commits em português, no presente, uma mudança por commit. O teste vai com a regra que ele prova.
- Antes de cada commit, veja o `git diff`: sem segredo, arquivo temporário ou captura perdida.
- Não reescreva histórico já enviado.
- Segredos nunca entram no repositório. `.env.example` leva só os nomes, e quem preenche as chaves é a Dryelle.
