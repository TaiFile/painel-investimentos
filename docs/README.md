# Documentação

| Documento | Conteúdo |
|---|---|
| [REGRAS_GERAIS.md](./REGRAS_GERAIS.md) | Arquitetura, segurança, boas práticas e git |
| [CONTEXTO.md](./CONTEXTO.md) | O que o painel faz, regras de negócio, fontes de dados e onde está cada coisa |
| [IA.md](./IA.md) | Como agentes de IA devem trabalhar aqui |
| [TESTES.md](./TESTES.md) | Quando e como criar testes |
| [decisoes/](./decisoes/README.md) | Por que as escolhas importantes foram feitas |
| [backend/docs](../backend/docs/README.md) | Guias do backend |
| [.agents/skills/](../.agents/skills/) | Roteiros por tarefa para agentes de IA; `.claude/skills` é um link para esta pasta |

Como instalar, ligar e usar o painel fica no [README](../README.md) da raiz.

## Onde colocar um documento novo

- Vale para o repositório inteiro: `docs/`. Vale só para uma parte: `<parte>/docs/`.
- Cada regra fica em um único lugar. Nos demais, use um link.
- Roteiro de uma tarefa frequente para a IA: `.agents/skills/<nome>/SKILL.md`, com link no [AGENTS.md](../AGENTS.md). As regras continuam em `docs/`.
- Todo documento novo entra no índice (`README.md`) da sua pasta.
