---
name: new-component
description: Use ao criar ou restilizar componente, página, cartão, tabela, gráfico, botão, CSS ou animação no frontend/, e quando algo estoura a largura, some no celular, fica ilegível em um dos temas ou não funciona pelo teclado.
---

# Componente e estilo

O painel é sóbrio: fundo neutro, cartões, um dourado para ação e destaque. Serve para ler números, não para impressionar.

## Antes de criar

1. Procure em `presentation/components/` e em `styles/estilo.css`.
2. Use o elemento do HTML antes de criar o seu: `button`, `select`, `dialog`, `details`.
3. Só separe um componente se ele se repete ou tem estado próprio.

## O que já existe

| Para | Use |
|---|---|
| Bloco com título | `Cartao` |
| Formulário em janela | `Dialogo`, com `.campos` |
| Número com unidade | `CampoNumero` |
| Escolher período ou tipo | `Abas` |
| Explicar um termo | `Ajuda`, o "?" |
| Subiu ou caiu | `Variacao` |
| Código do ativo | `Monograma` |
| Linha no tempo, com comparação | `GraficoLinha` |
| Partes de um todo | `Rosca` |
| Ganho e perda em colunas | `ColunasDeGanho` |

| Para | Classe |
|---|---|
| Ação principal, secundária e só com ícone | `botao`, `botao discreto`, `icone` |
| Ação que apaga | `excluir` |
| Texto de apoio, aviso e tela vazia | `suave`, `aviso`, `cartao vazio` |
| Nota no fim do cartão | `fontes` |
| Blocos lado a lado e empilhados | `grade-respostas`, `pilha` |
| Número alinhado à direita | `num` |
| Tabela que pode passar da largura | `rolar`, em volta dela |

## Aparência

- Cores só pelas variáveis do topo de `estilo.css`. Cor nova precisa de valor nos dois temas.
- `--alta` e `--queda` são para ganho e perda, e `--queda` também para erro. Séries de gráfico usam `--serie-1` a `--serie-8`.
- CSS junto do bloco parecido. `style` no elemento só para medida calculada, como a largura de uma barra.
- Estilo para celular nos `@media` do fim do arquivo: até `48rem`, o menu vai para baixo.
- Filho de grade ou flex que tem texto longo precisa de `min-width: 0`; coluna flexível é `minmax(0, 1fr)`. É a causa comum de estouro.

## Movimento

Só para responder a uma ação, em até 0,2s, como em `input[role=switch]`. Anime `transform`, `translate`, `opacity` ou cor, não `width`, `height` nem `margin`. Toda transição nova entra na regra `prefers-reduced-motion`, na última linha de `estilo.css`. Número não conta de zero até o valor.

## Acessibilidade

- `button` para ação, `a` com `href="#/..."` para navegação.
- Botão só com ícone tem `aria-label`. Botão repetido em lista diz de qual item: `aria-label={`Limite de ${c.categoria}`}`.
- Resultado que aparece sem mudar de página usa `role="status"`; erro, `role="alert"`.
- Cor não é o único sinal: seta, sinal de mais ou menos, `aria-pressed` ou texto acompanha.
- Gráfico tem `descricao` e é percorrido pelas setas do teclado. Copie de `GraficoLinha`.

## Validação

Com o `./dev.sh`, olhe em 1280px e em 375px, nos dois temas, com nome longo, sem preço e com "Esconder valores" ligado. Percorra só com o teclado. Página nova entra em um dos testes de largura no celular: o de `e2e/fluxos/acompanhar.spec.ts`, se tem link, ou o de `ferramentas.spec.ts`, pela rota.
