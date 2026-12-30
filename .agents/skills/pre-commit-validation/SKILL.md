---
name: pre-commit-validation
description: Use antes de fazer commit, push ou abrir PR neste repositório, e antes de dizer que uma mudança está pronta, concluída ou passando.
---

# Validar antes do commit

Só afirme que algo passou depois de rodar o comando nesta versão do código e ler o resultado.

## 1. Conferir a branch e o conteúdo

```bash
git branch --show-current     # nunca main
git status --short            # inclui arquivos novos
git diff HEAD
```

- Há mudança que você não fez? Pare e pergunte.
- A mudança tem um assunto só? Se não, separe em commits ou branches.

## 2. Rodar o que a mudança afeta

| Arquivos alterados | O que rodar |
|---|---|
| `backend/`, `frontend/`, `e2e/` ou os `docker-compose` | `./testar.sh tudo` |
| `smoke/` ou `painel.command` | `./testar.sh smoke`, com o painel ligado; só lê |
| `.claude/` ou `.agents/` | confira se o JSON é válido, execute o hook alterado e abra os caminhos citados |
| Só documentação | confira links, comandos e nomes citados |

Durante o trabalho, rode só os testes afetados. Antes do commit, a suíte inteira.

- Leia o código de saída do próprio `testar.sh`. Com `| tail`, o que aparece é o do `tail`.
- `./testar.sh smoke` confere o painel que está no ar, não o código novo. Para isso, ele precisa ser reconstruído, o que mexe no painel da pessoa: peça antes.
- Se algo falhar, descubra a causa. Falha que já existia na `main` precisa ser demonstrada, não suposta.

## 3. Revisar o diff

Siga os itens de `pr-review` sobre o próprio diff. Além deles, confira log de depuração, código comentado, arquivo temporário e documentação que ficou desatualizada.

## 4. Preparar

Adicione os arquivos pelo nome, não com `git add .`. Depois:

```bash
git diff --cached --stat
./.githooks/pre-commit        # procura dados pessoais e senhas no que foi preparado
```

Se a trava acusar um dado real, tire-o do código e avise o usuário. Nunca use `--no-verify`.

## 5. Commit

Formato em [Conventional Commits](../../../docs/REGRAS_GERAIS.md#conventional-commits), em português e sem crédito à IA. Só faça commit, push ou PR se o usuário pediu.

## Relatório

1. **Passou**: comando e resultado, com o número de testes.
2. **Falhou**: o quê e por quê.
3. **Não executado**: o quê e o motivo.
