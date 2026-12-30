# 0001: estrutura do WebProjectDemo, em Kotlin

- Status: aceita
- Data: 2026-12-30

## Contexto

O [WebProjectDemo](https://github.com/TaiFile/WebProjectDemo) é o template de arquitetura, pastas e documentação dos projetos. O painel já usava features, mas sem camadas dentro delas: algumas juntavam controller, service e SQL em um arquivo. Também não tinha docs nem regras para IA.

## Decisão

- Seguir do template a organização das features em camadas, os docs, as skills e as regras de git.
- Manter o backend em Kotlin.
- Manter o acesso ao banco por JDBC, com o SQL nos repositories.
- Manter o código em português, embora o template peça inglês.
- Acrescentar a camada `ferramentas/`, que o template não tem, para o MCP.

## Alternativas

- **Copiar só os documentos**: eles descreveriam pastas que não existem.
- **Partir do template e portar o painel, ou reescrever em Java**: refaria o que já funciona e está testado.
- **Trazer JPA e login com JWT**: mudam comportamento. O login continua necessário antes de publicar na internet e fica para um trabalho próprio.

## Consequências

- Fica mais fácil achar cada coisa e passar de um projeto para o outro.
- Há mais arquivos, e alguns são pequenos.
- As pastas `common/` e `infrastructure/` continuam sem subpastas, porque têm poucos arquivos.
