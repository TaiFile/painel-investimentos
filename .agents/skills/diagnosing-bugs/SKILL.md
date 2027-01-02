---
name: diagnosing-bugs
description: Use diante de bug, erro 500, status inesperado, número errado na tela, teste falhando ou intermitente, build ou CI quebrados, ou painel que não sobe, antes de propor qualquer correção.
---

# Diagnosticar bugs

Só corrija depois de conseguir explicar a causa: qual entrada ou estado, em qual linha, produz o erro. Se o usuário pediu só o diagnóstico, pare no passo 4 e relate.

## 1. Reproduzir

- Anote o pedido exato, o esperado e o que aconteceu.
- Leia a mensagem inteira, até a última `Caused by`. Logs: `docker compose logs backend`.
- Transforme o caso no menor teste que falha. Use como base:

| Onde | Teste |
|---|---|
| Conta ou regra do backend | `SaldosTest`, `MontarPainelTest` |
| Rota, validação ou banco | `ApiTest` |
| Fonte da internet ou cache | `MercadoTest`, com `internet.trocar` e `internet.derrubar` |
| Ferramenta do Claude | `McpTest` |
| Conta do frontend | `frontend/tests/unit/` |
| Tela | `frontend/tests/integration/` |

No front, use a skill `component-testing`. Veja na aba de rede se o erro é da tela ou da resposta da API.

Não reproduza com os dados reais da carteira: invente valores que causem o mesmo erro. Não conseguiu reproduzir? Diga isso e levante mais dados. Não corrija no palpite.

## 2. Localizar

- Siga o dado pelas camadas e ache o primeiro ponto em que ele já está errado: tela, `domain/`, API, service, repository, banco ou fonte externa.
- Número de mercado errado ou velho? Veja antes se a fonte respondeu: o `Fontes` registra a falha no log e devolve o último resultado bom.
- Funcionava antes? `git log --oneline -- <arquivo>` mostra o que mudou.

## 3. Testar uma hipótese por vez

Escreva "a causa é X, porque Y" e o resultado que provaria o contrário. Mude uma coisa só e observe. Se a hipótese cair, desfaça a mudança antes da próxima. Depois de três hipóteses derrubadas, pare e reveja o que você deu como certo.

Log temporário não leva dado da carteira e sai antes do commit.

## 4. Confirmar a causa

A causa está confirmada quando explica **todos** os sintomas e você consegue ligar e desligar o erro mexendo só nela. Depois, procure o mesmo erro em outros lugares.

## 5. Corrigir

1. Mantenha o teste que falha pelo motivo certo.
2. Corrija na origem, com a menor mudança. Um valor padrão no ponto em que o erro aparece costuma só escondê-lo.
3. Veja o teste passar. Desfaça a correção por um instante e veja-o falhar de novo.
4. Siga `pre-commit-validation`.

## Causas que já aconteceram aqui

São pistas, não respostas: confirme antes de usar. Bug novo com causa que pode se repetir? Acrescente uma linha.

| Sintoma | Causa |
|---|---|
| O e2e "no celular, as telas novas não passam da largura" mede 633 em vez de 375 | o gráfico nasce com 600 px e só depois se ajusta (`GraficoLinha.tsx`), e o teste mede antes. Com `max-width: 100%` em `.grafico`, passa |

## Relatório

1. **Sintoma** e como reproduzir.
2. **Causa**, com `arquivo:linha`, e a evidência que a confirma.
3. **Correção** feita ou sugerida, e o teste que a cobre.
4. **O que não foi confirmado.** Se a causa ainda é hipótese, diga que é.
