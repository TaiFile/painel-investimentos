---
name: pr-review
description: Use ao revisar um PR, uma branch ou o diff local deste repositório, inclusive o próprio trabalho antes de abrir o PR.
---

# Revisar mudanças

A revisão procura problemas concretos. Não altere arquivos nem publique comentários no PR sem que peçam.

## Levantar o diff

```bash
git fetch origin
git diff origin/main...HEAD   # commits da branch
git diff HEAD                 # mudanças ainda não commitadas
git status --short            # arquivos novos não aparecem no diff
```

Leia também o código em volta e quem chama o que mudou.

## O que procurar

1. **Dado pessoal**: ativo, preço, extrato ou senha de verdade em código, teste, log ou doc.
2. **Acesso**: algo afrouxa o `Porteiro` ou abre uma porta para fora deste computador?
3. **Entrada**: há `@Valid` e limites? Texto da internet é tratado como não confiável?
4. **Dinheiro**: conta em centavos, arredondamento, divisão por zero e valor ausente tratado como zero.
5. **Falha parcial**: várias escritas fora de `escrita.umaPorVez`. O que sobra no banco se a segunda falhar?
6. **Saldo**: mudança em operações sem `conferirSaldos`.
7. **Fonte fora do ar**: a tela continua funcionando e avisa?
8. **Contrato**: rota, campo ou ferramenta alterada quebra o frontend, o MCP ou o cache gravado?
9. **Banco**: migração existente editada ou dados atuais ignorados.
10. **Camadas**: SQL fora do repository ou regra de negócio no controller.
11. **Testes**: seguem `docs/TESTES.md`? Falhariam se a mudança fosse desfeita?
12. **Decisões**: contraria algo em `docs/decisoes/`?

## Confirmar antes de relatar

Para cada suspeita, encontre a entrada ou o estado que causa o erro e siga o código até o resultado. Sem esse cenário, descarte ou apresente como dúvida. Problema que já existia antes do diff vai separado.

## Resultado

Liste os problemas do mais grave ao menos grave, cada um com `arquivo:linha`, o que está errado, o cenário que causa a falha e a correção sugerida. Termine com o que foi executado e o que não foi verificado. Se não encontrou problemas, diga isso.
