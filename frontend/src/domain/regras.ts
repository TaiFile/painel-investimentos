// Cálculos de exibição. Sem React e sem rede.
import type { Classe, Operacao, PontoHistorico, Posicao, Provento } from './modelos.ts'

export function dividirPorClasse(posicoes: Posicao[]) {
  const somas = new Map<Classe, number>()
  for (const p of posicoes) if (p.valor) somas.set(p.classe, (somas.get(p.classe) ?? 0) + p.valor)
  return [...somas].map(([classe, valor]) => ({ classe, valor })).sort((a, b) => b.valor - a.valor)
}

export const PERIODOS = [
  { nome: '7D', dias: 7 }, { nome: '1M', dias: 31 }, { nome: '6M', dias: 183 }, { nome: '1A', dias: 366 }, { nome: 'Tudo', dias: Infinity },
]
const DIA = 864e5

/** Dias dentro do período, contados do último gravado. Mantém ao menos dois, para haver linha. */
export function recortar<T extends { data: string }>(pontos: T[], dias: number): T[] {
  if (pontos.length < 2) return pontos
  const fim = Date.parse(pontos.at(-1)!.data)
  const dentro = pontos.filter(p => fim - Date.parse(p.data) <= dias * DIA)
  return dentro.length >= 2 ? dentro : pontos.slice(-2)
}

/**
 * Rentabilidade acumulada a partir do primeiro dia do período. Encadeia as variações
 * diárias, então aportes não inflam o número. Dia sem um dos dados fica fora dos dois lados.
 */
export function rentabilidade(pontos: PontoHistorico[]) {
  let carteira = 1, ibovespa = 1
  return pontos.map((p, i) => {
    if (i > 0 && p.diaPct !== null && p.ibovespaPct !== null) {
      carteira *= 1 + p.diaPct / 100
      ibovespa *= 1 + p.ibovespaPct / 100
    }
    return { data: p.data, carteira: (carteira - 1) * 100, ibovespa: (ibovespa - 1) * 100 }
  })
}

/** Quanto do dinheiro está no maior ativo. */
export function concentracao(posicoes: Posicao[]) {
  const comValor = posicoes.filter(p => (p.valor ?? 0) > 0)
  const total = comValor.reduce((s, p) => s + p.valor!, 0)
  if (total === 0) return null
  const maior = comValor.reduce((m, p) => (p.valor! > m.valor! ? p : m))
  return { maior, pesoMaior: maior.valor! / total, quantidade: comValor.length }
}

/** Os dois que mais somaram e os dois que mais tiraram desde a compra, em reais. */
export function extremos(posicoes: Posicao[]) {
  const l = posicoes.filter(p => p.resultado !== null).sort((a, b) => b.resultado! - a.resultado!)
  return l.length <= 4 ? l : [...l.slice(0, 2), ...l.slice(-2)]
}

/** Quantos meses do calendário, contando o primeiro e o atual. */
export function mesesDesde(data: string, hoje: string) {
  const [a, m] = data.split('-').map(Number), [ah, mh] = hoje.split('-').map(Number)
  return Math.max(1, (ah - a) * 12 + mh - m + 1)
}

/** Totais dos últimos 12 meses, incluindo os meses sem nada. */
export function proventosPorMes(proventos: Provento[], hoje: string) {
  const [ano, mes] = hoje.split('-').map(Number)
  return Array.from({ length: 12 }, (_, i) => {
    const chave = new Date(Date.UTC(ano, mes - 12 + i, 1)).toISOString().slice(0, 7)
    return { mes: chave, valor: proventos.filter(p => p.data.startsWith(chave)).reduce((s, p) => s + p.valor, 0) }
  })
}

const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export function filtrarPosicoes(posicoes: Posicao[], busca: string, classe: Classe | null) {
  const b = semAcento(busca.trim())
  return posicoes.filter(p => (!classe || p.classe === classe) && semAcento(`${p.ticker} ${p.nome}`).includes(b))
}

export type Lancamento =
  | { origem: 'operacao'; data: string; item: Operacao }
  | { origem: 'provento'; data: string; item: Provento }

export function juntarLancamentos(operacoes: Operacao[], proventos: Provento[]): Lancamento[] {
  return [
    ...operacoes.map(item => ({ origem: 'operacao' as const, data: item.data, item })),
    ...proventos.map(item => ({ origem: 'provento' as const, data: item.data, item })),
  ].sort((a, b) => b.data.localeCompare(a.data))
}

/** Lê números como se escreve no Brasil: 1.234,56, 10.000 e 0,5. Também aceita 1234.56. */
export function lerNumero(s: string) {
  const t = s.trim()
  const comMilhar = t.includes(',') || /^[1-9]\d{0,2}(\.\d{3})+$/.test(t)
  return t === '' ? NaN : Number(comMilhar ? t.replace(/\./g, '').replace(',', '.') : t)
}
export const hojeEmSaoPaulo = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
