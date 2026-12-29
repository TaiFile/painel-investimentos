// Formato do resultado: uma linha por peça e, na primeira falha, o que fazer.
const DICAS = {
  'Página abre': 'Veja o que houve: docker compose logs frontend',
  'Backend responde': 'O backend está parado ou não subiu. Veja: docker compose logs backend',
  'Banco de dados conectado': 'O backend está no ar, mas não alcança o Postgres. Veja: docker compose logs banco',
  'Carteira carrega e as contas batem': 'O banco responde, mas a leitura falhou. Veja: docker compose logs backend',
  'Outros sites não leem sua carteira': 'A proteção de acesso falhou. Pare o painel até corrigir: docker compose stop',
  'Claude consegue acessar (MCP)': 'A página funciona; o problema é só no servidor MCP (pasta mcp do backend).',
}

export default async function* relatorio(eventos) {
  let certas = 0
  const falhas = []
  yield '\n'
  for await (const { type, data } of eventos) {
    if (data?.nesting !== 0 || !(data.name in DICAS)) continue
    if (type === 'test:pass') { certas++; yield `  ✅ ${data.name}\n` }
    if (type === 'test:fail') { falhas.push(data); yield `  ❌ ${data.name}\n` }
  }
  if (falhas.length === 0 && certas === Object.keys(DICAS).length) {
    yield '\n  Tudo funcionando.\n\n'
    return
  }
  // As falhas seguintes costumam ser consequência da primeira.
  const [f] = falhas
  yield f
    ? `\n  Comece por: ${f.name}\n  ${DICAS[f.name]}\n  Detalhe: ${String(f.details.error.cause?.message ?? f.details.error.message).split('\n')[0]}\n\n`
    : '\n  A conferência não chegou ao fim. Rode de novo.\n\n'
  if (!f) process.exitCode = 1
}
