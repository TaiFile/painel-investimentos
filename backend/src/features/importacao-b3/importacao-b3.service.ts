import { paraCentavos } from '../../common/dinheiro.ts'
import { ErroDePedido } from '../../common/erros.ts'
import { type Banco, transacao } from '../../infrastructure/banco.ts'
import { garantirAtivo } from '../ativos/ativos.ts'
import { conferirSaldos } from '../carteira/carteira.service.ts'

const COLUNAS = ['Entrada/Saída', 'Data', 'Movimentação', 'Produto', 'Quantidade', 'Valor da Operação'] as const
const PROVENTOS: Record<string, string> = {
  'rendimento': 'Rendimento',
  'dividendo': 'Dividendo',
  'juros sobre capital próprio': 'Juros sobre capital próprio',
}
// Só papéis de bolsa: "PETR4 - NOME". Tesouro e CDB não têm esse formato.
const PAPEL = /^([A-Z][A-Z0-9]{3}\d{1,2}) - (.+)$/

export interface ResultadoImportacao { novas: number; jaExistiam: number; ignoradas: string[] }

/** Lê o extrato de Movimentação da B3. Importar de novo um período repetido não duplica. */
export async function importarMovimentacao(db: Banco, linhas: unknown[][]): Promise<ResultadoImportacao> {
  const cabecalho = linhas[0]?.map(v => String(v ?? '').trim()) ?? []
  const col = Object.fromEntries(COLUNAS.map(c => [c, cabecalho.indexOf(c)]))
  const falta = COLUNAS.filter(c => col[c] < 0)
  if (falta.length) throw new ErroDePedido(`Este arquivo não parece ser o extrato de Movimentação da B3. Falta: ${falta.join(', ')}.`)

  const r: ResultadoImportacao = { novas: 0, jaExistiam: 0, ignoradas: [] }
  const vistas = new Map<string, number>()

  await transacao(db, async c => {
    for (const l of linhas.slice(1)) {
      const entrada = String(l[col['Entrada/Saída']]) === 'Credito'
      const mov = String(l[col['Movimentação']]).trim()
      const produto = String(l[col['Produto']]).trim()
      const dataBr = String(l[col['Data']])
      const quantidade = Number(l[col['Quantidade']])
      const valor = Number(l[col['Valor da Operação']])

      const papel = PAPEL.exec(produto)
      const operacao = mov === 'Transferência - Liquidação'
      const provento = entrada ? PROVENTOS[mov.toLowerCase()] : undefined
      const d = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dataBr)
      if (!papel || !d || !(operacao || provento) || !(valor > 0) || (operacao && !(quantidade > 0))) {
        r.ignoradas.push(`${dataBr}  ${mov}  ${produto}`)
        continue
      }
      const [, ticker, nome] = papel
      const data = `${d[3]}-${d[2]}-${d[1]}`
      const centavos = paraCentavos(valor)
      const tipo = operacao ? (entrada ? 'compra' : 'venda') : provento!

      // Duas linhas idênticas no mesmo arquivo são duas operações: a chave leva a ordem.
      const base = [data, ticker, tipo, quantidade, centavos].join('|')
      const n = (vistas.get(base) ?? 0) + 1
      vistas.set(base, n)
      const chave = `${base}|${n}`
      const tabela = operacao ? 'operacoes' : 'proventos'
      if ((await c.query(`SELECT 1 FROM ${tabela} WHERE chave_b3 = $1`, [chave])).rowCount) { r.jaExistiam++; continue }

      await garantirAtivo(c, ticker, nome.replace(/\s+/g, ' '))

      // Lançada antes à mão ou pelo Claude? A B3 usa a data da liquidação, dias depois da compra.
      const manual = (await c.query<{ id: number }>(
        `SELECT id FROM ${tabela} WHERE chave_b3 IS NULL AND ticker = $1 AND tipo = $2 AND centavos = $3
         AND data BETWEEN $4::date - 7 AND $4::date ${operacao ? 'AND quantidade = $5' : ''} ORDER BY data LIMIT 1`,
        operacao ? [ticker, tipo, centavos, data, quantidade] : [ticker, tipo, centavos, data])).rows[0]
      if (manual) {
        await c.query(`UPDATE ${tabela} SET chave_b3 = $1 WHERE id = $2`, [chave, manual.id])
        r.jaExistiam++
        continue
      }
      if (operacao) {
        await c.query('INSERT INTO operacoes (data, ticker, tipo, quantidade, centavos, chave_b3) VALUES ($1, $2, $3, $4, $5, $6)',
          [data, ticker, tipo, quantidade, centavos, chave])
      } else {
        await c.query('INSERT INTO proventos (data, ticker, tipo, centavos, chave_b3) VALUES ($1, $2, $3, $4, $5)',
          [data, ticker, tipo, centavos, chave])
      }
      r.novas++
    }
    await conferirSaldos(c)
  })
  return r
}
