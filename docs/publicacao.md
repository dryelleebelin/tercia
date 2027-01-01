# Publicação

O banco fica na Neon e o site na Vercel. As chaves são preenchidas pela Dryelle, direto nos painéis ou em um arquivo que o Git ignora.

## 1. Repositório no GitHub

Crie um repositório vazio, sem README, sem licença e sem `.gitignore`. O endereço dele basta para o primeiro envio.

## 2. Banco na Neon

1. Crie um projeto na região **AWS US East 1 (N. Virginia)**, a mesma em que a Vercel roda as funções por padrão.
2. Em **Connect**, copie os dois endereços: o direto, sem `-pooler` no nome, e o agrupado, com `-pooler`. Nos dois, troque `sslmode=require` por `sslmode=verify-full`.
3. Na pasta do projeto, crie o arquivo `.env.neon` com o endereço **direto** em `DATABASE_URL`. O Git ignora esse arquivo.
4. Crie as tabelas e as 200 peças:

```sh
node --env-file=.env.neon scripts/migrate.ts
```

As migrações usam o endereço direto. O site usa o agrupado, porque cada função da Vercel abre conexões próprias. Os bloqueios da reserva duram só a transação, e por isso funcionam nele.

## 3. Site na Vercel

1. Importe o repositório. A Vercel reconhece o Astro, e as opções de build ficam como estão.
2. Antes do primeiro deploy, preencha as variáveis de ambiente:
   - `DATABASE_URL`: o endereço **agrupado** da Neon.
   - `ADDRESS_HMAC_KEY`: um texto aleatório de pelo menos 32 caracteres. Este comando gera um:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

3. Faça o deploy.

## 4. Conferência no endereço público

- Reservar um número, confirmar, ver a gravação e cancelar.
- Abrir o link da reserva em outra janela, sem o cookie: a peça aparece, o botão de cancelar não.
- Rodar o Lighthouse de celular e anotar o resultado em [progresso.md](progresso.md).
