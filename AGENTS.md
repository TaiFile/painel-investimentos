# Instruções para agentes de IA

Este arquivo é só a porta de entrada; as regras ficam nos docs. Antes de alterar qualquer coisa, leia:

1. [docs/IA.md](./docs/IA.md): como a IA deve trabalhar neste repositório.
2. [docs/REGRAS_GERAIS.md](./docs/REGRAS_GERAIS.md): arquitetura, segurança e git.
3. [docs/TESTES.md](./docs/TESTES.md): quando e como criar testes.
4. [backend/docs/IA.md](./backend/docs/IA.md), se for alterar o `backend/`.

Depois, conforme a tarefa:

| Tarefa | Consulte |
|---|---|
| Entender uma regra de negócio ou achar onde algo fica | [docs/CONTEXTO.md](./docs/CONTEXTO.md) |
| Escrever ou mover código no backend | [spring-boot](./.agents/skills/spring-boot/SKILL.md) |
| Criar ou alterar rota ou ferramenta MCP | [new-endpoint](./.agents/skills/new-endpoint/SKILL.md) |
| Alterar o banco | [database-change](./.agents/skills/database-change/SKILL.md) |
| Investigar bug, erro ou teste falhando | [diagnosing-bugs](./.agents/skills/diagnosing-bugs/SKILL.md) |
| Validar antes de commit, push ou PR | [pre-commit-validation](./.agents/skills/pre-commit-validation/SKILL.md) |
| Revisar PR, branch ou diff | [pr-review](./.agents/skills/pr-review/SKILL.md) |
| Entender ou contrariar uma decisão técnica | [docs/decisoes/](./docs/decisoes/README.md) |

Um pedido explícito do usuário vale mais que estes documentos.
