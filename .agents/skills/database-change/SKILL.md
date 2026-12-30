---
name: database-change
description: Use ao criar ou alterar tabela, coluna, índice, restrição ou migração Flyway, e quando o backend não sobe por erro de migração.
---

# Alterar o banco

O banco guarda o histórico financeiro de uma pessoa e não tem cópia automática.

## Antes de implementar

1. Leia as migrações em `backend/src/main/resources/db/migration/` e os repositories que usam a tabela. `CarteiraRepository` e `ImportacaoB3Repository` leem ou gravam tabelas de outras features.
2. Decida o que acontece com as linhas que já existem. Coluna obrigatória precisa de `DEFAULT` ou de preenchimento antes do `NOT NULL`.
3. Se a mudança apaga ou converte dados, peça autorização antes.

## Implementar

1. Crie `V<n>__descricao.sql` com o próximo número livre. Nunca edite uma migração existente: a V1 também representa os bancos criados pela versão em TypeScript.
2. Atualize o repository e, se o campo aparece na API, o DTO.
3. Tabela nova entra na limpeza dos testes: `bancoLimpo` em `Integracao.kt` e `limparBanco` em `e2e/apoio/painel.ts`.
4. Dinheiro é `BIGINT` em centavos. Lista fechada de valores tem `CHECK`, com os mesmos textos do enum.

Exemplo de coluna obrigatória: criar, preencher e só então exigir.

```sql
ALTER TABLE proventos ADD COLUMN moeda TEXT;
UPDATE proventos SET moeda = 'BRL';
ALTER TABLE proventos ALTER COLUMN moeda SET NOT NULL;
```

## Validação

- Teste de integração, com Postgres real. Se a migração mexe em dados, teste com linhas já gravadas.
- `BancoAntigoTest` precisa continuar passando.
- Não teste a migração no painel de verdade. Use o `./testar.sh` ou o `./dev.sh`.
- No PR, lembre de fazer backup antes de atualizar; o comando está no README.

Para concluir, siga `pre-commit-validation`.
