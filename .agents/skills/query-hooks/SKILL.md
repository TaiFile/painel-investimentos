---
name: query-hooks
description: Use ao buscar dados da API no frontend/, criar ou alterar hook, lista, detalhe, filtro, período ou ordenação, e quando a tela mostra dados antigos, pisca, não se atualiza ou busca sem parar.
---

# Buscar dados

O projeto não usa TanStack Query. A busca passa por `useConsulta`, em `application/useConsulta.ts`, e cada consulta tem o próprio hook, quase sempre de uma linha em `useMercado.ts`:

```ts
export const useGanhos = (versao: number, ticker = '') => useConsulta(() => painelApi.ganhos(ticker), `${ticker}|${versao}`)
```

O endereço entra em `painel.api.ts` e o tipo em `domain/modelos.ts`. Texto que vai na URL passa por `encodeURIComponent` ou `URLSearchParams`.

## A chave

O segundo argumento decide quando buscar de novo.

- Inclua **tudo** que muda a resposta: ativo, período, comparação, mês. O que faltar deixa a tela com dados antigos.
- Inclua `versao` se a resposta depende da carteira ou do que o backend atualiza. Ela vem de `usePainel` e sobe depois de cada gravação, ao voltar para a aba e a cada 5 minutos. Sem ela, a tela não acompanha.
- Não há cache entre páginas: ao voltar, busca de novo.

Painel, operações e proventos já vêm de `usePainel`, por propriedade. Não os busque outra vez.

## Filtros e períodos

- Filtro sobre uma lista que já veio inteira é conta: função pura em `domain/regras.ts`, como `procurarMovimentos`.
- Escolha que a pessoa espera reencontrar usa `useSalvo`, com um `serve` que recusa formato antigo. O resto é `useState`.
- Período e tipo usam o componente `Abas`.

## Os quatro estados

| Estado | O que mostrar |
|---|---|
| Primeira carga: sem `dados` e sem `erro` | `<p className="suave" role="status">` com o que está abrindo |
| Falha sem dados | `<p className="aviso" role="alert">{erro}</p>`, nunca a mensagem de lista vazia. Ofereça `repetir` em "Tentar de novo" |
| Vazio | o que fazer agora: importar, conectar o banco ou ligar o investimento |
| Falha com dados na tela | o aviso **e** os dados anteriores |

O modelo é `pages/Gastos.tsx`. Durante a nova busca, `dados` ainda é da chave anterior. Se isso enganar a pessoa, esconda: `useAtivo` só devolve o ativo se o código for o pedido.

Fonte da internet fora do ar não é erro da API: a resposta vem com o que há e o nome do que faltou, como `semPreco`. Avise na tela.

## Validação

Teste o dado na tela, o vazio, a falha e, se há filtro, a consulta enviada. Veja `índices: erro na API oferece tentar de novo`, em `mercado.test.tsx`.
