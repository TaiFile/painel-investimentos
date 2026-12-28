import type { Classe } from '../../common/campos.ts'
import { ErroDePedido } from '../../common/erros.ts'
import type { Consulta } from '../../infrastructure/banco.ts'

const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase()

export function classificar(nome: string): Classe {
  const n = semAcento(nome)
  if (/IMOBILIARIO|\bFII\b/.test(n)) return 'Fundo imobiliário'
  // A B3 corta nomes longos, então "FUNDO DE INDICE" pode chegar como "FUNDO DE I".
  if (/\bETF\b|\bFUNDO\b|\bFDO\b/.test(n)) return 'ETF'
  return 'Ação'
}

export async function garantirAtivo(c: Consulta, ticker: string, nome?: string, classe?: Classe) {
  if ((await c.query('SELECT 1 FROM ativos WHERE ticker = $1', [ticker])).rowCount) return
  if (!nome) throw new ErroDePedido(`${ticker} ainda não está cadastrado. Informe também o nome do ativo.`)
  await c.query('INSERT INTO ativos (ticker, nome, classe) VALUES ($1, $2, $3)', [ticker, nome, classe ?? classificar(nome)])
}
