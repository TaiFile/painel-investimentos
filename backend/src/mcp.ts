// Servidor MCP local (stdio): deixa o Claude ler e atualizar o painel.
// O stdout é do protocolo. Para depurar, use console.error.
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { abrirBanco } from './infrastructure/banco.ts'
import { criarServidorMcp } from './mcp-servidor.ts'

const db = abrirBanco()
process.stdin.once('end', () => { void db.end().then(() => process.exit(0)) })
await criarServidorMcp(db).connect(new StdioServerTransport())
