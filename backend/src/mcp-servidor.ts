import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { ferramentasCarteira } from './features/carteira/carteira.tools.ts'
import { ferramentasFechamentos } from './features/fechamentos/fechamentos.tools.ts'
import { ferramentasMetas } from './features/metas/metas.tools.ts'
import { ferramentasOperacoes } from './features/operacoes/operacoes.tools.ts'
import { ferramentasProventos } from './features/proventos/proventos.tools.ts'
import type { Banco } from './infrastructure/banco.ts'

/** Não escolhe o transporte: serve para o stdio de hoje, para testes e para HTTP no futuro. */
export function criarServidorMcp(db: Banco) {
  const servidor = new McpServer({ name: 'painel-investimentos', version: '0.1.0' })
  for (const registrar of [ferramentasCarteira, ferramentasOperacoes, ferramentasProventos, ferramentasFechamentos, ferramentasMetas]) {
    registrar(servidor, db)
  }
  return servidor
}
