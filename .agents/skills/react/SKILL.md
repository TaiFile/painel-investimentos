---
name: react
description: Use ao escrever, mover ou refatorar código em frontend/ (página, rota, menu, hook, chamada à API, conta, estilo ou teste), ou ao decidir em que camada ou pasta algo fica no front.
---

# Código do front

Aqui ficam as decisões de estrutura. As camadas estão em `docs/REGRAS_GERAIS.md`. Antes de escrever, carregue também a skill da tarefa:

- `query-hooks`: buscar e mostrar dados, filtros e períodos.
- `mutation-services`: formulário, envio, exclusão e importação.
- `new-component`: componente, página ou estilo novo.
- `component-testing`: qualquer mudança com comportamento. Quase toda tarefa precisa dela.

Rota nova na API também pede `new-endpoint`.

## Onde colocar

| O que é | Onde fica (em `frontend/src`) |
|---|---|
| Formato do que a API devolve ou recebe | `domain/modelos.ts` |
| Conta, filtro ou ordenação, em função pura | `domain/`: `regras.ts` ou o arquivo do assunto, como `calculadoras.ts` |
| Endereço da API | `infrastructure/painel.api.ts`, e só nele |
| Algo guardado no navegador | `infrastructure/preferencias.ts`, usado por `useSalvo` |
| Hook que busca ou coordena | `application/` |
| Página | `presentation/pages/` |
| Parte de uma página | `presentation/components/` |
| Número, data e dinheiro como texto | `presentation/formatters/formato.ts` |
| Texto longo de explicação | `presentation/textos/` |

`presentation` usa `application` e `domain`; `application` usa `infrastructure` e `domain`. `domain` não importa de nenhuma outra. Componente não chama `painelApi` nem `fetch`.

## Página nova

1. Crie em `presentation/pages/`.
2. Registre em `PAGINAS`, em `layout/Moldura.tsx`, se entra no menu. Se não entra, em `OUTRAS`, em `App.tsx`.
3. Acrescente o caso em `conteudo()`, em `App.tsx`. Não depende da carteira nem do dia escolhido? Ponha também em `semCarteira`.

A rota fica no `#` e aceita um parâmetro: `#/ativos/EXMP3`. `useRota` descarta parâmetro com outro caractere além de letra, número e hífen. Rota desconhecida abre a Visão geral.

## Decisões que valem para tudo

- **Sem biblioteca de rota, de estado, de busca, de componentes ou de gráfico.** Dependência nova só com autorização.
- **Dinheiro da pessoa** passa por `useDinheiro()`, que respeita "Esconder valores". `preco` é só para preço de mercado ou para o que ela está digitando.
- **Não invente número**: valor `null` vira aviso ou some da tela, nunca zero.
- **Hoje** é `hojeEmSaoPaulo()`, não `new Date()`.
- **Texto da tela**: português, frase curta, verbo no botão. O erro diz o que aconteceu e o que fazer. Nada recomenda comprar ou vender.
- **Segurança**: não use `dangerouslySetInnerHTML`. Link que veio da internet abre com `rel="noreferrer"`.
- **Import** leva a extensão: `./Cartao.tsx`.

## Validação

Durante o trabalho, em `frontend/`: `npm run typecheck` e `npm test`. Para ver a tela, `./dev.sh`, que usa um banco à parte. Para concluir, siga `pre-commit-validation`.
