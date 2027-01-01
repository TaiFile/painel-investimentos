// Cálculos de exibição. Sem React e sem rede.
import type { Aplicacao, Classe, GanhosDoAtivo, Operacao, Movimento, PeriodoRentabilidade, PontoHistorico, Posicao, Provento, Rentabilidade, ResumoDoMes, TipoMovimento } from './modelos.ts'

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

/** Quanto sobra por mês, em média. O primeiro e o atual ficam fora, porque costumam estar pela metade. */
export function mediaQueSobra(meses: ResumoDoMes[]) {
  const inteiros = meses.slice(1, -1)
  return inteiros.length ? { valor: inteiros.reduce((s, m) => s + m.sobrou, 0) / inteiros.length, meses: inteiros.length } : null
}

export const procurarMovimentos = (lista: Movimento[], busca: string, tipo: TipoMovimento | 'tudo', categoria: string) =>
  lista.filter(m => (tipo === 'tudo' || m.tipo === tipo) && (!categoria || m.categoria === categoria) && semAcento(`${m.descricao} ${m.categoria ?? ''}`).includes(semAcento(busca.trim())))

export function filtrarAplicacoes(aplicacoes: Aplicacao[], busca: string) {
  const b = semAcento(busca.trim())
  return aplicacoes.filter(a => semAcento(`${a.nome} ${a.instituicao} renda fixa`).includes(b))
}

export interface FonteDeGanho { vale: number; dias: { data: string; valor: number }[]; meses: { mes: string; valor: number }[] }
const DIAS_GUARDADOS = 30

/** Soma os ganhos em reais de fontes diferentes, como a bolsa e a renda fixa. null sem nenhum ganho. */
export function somarGanhos(fontes: FonteDeGanho[], hoje: string) {
  // Cada fonte traz no máximo 30 dias. Antes disso, uma delas ficaria de fora da soma.
  const inicio = fontes.filter(f => f.dias.length >= DIAS_GUARDADOS).map(f => f.dias[0].data).sort().at(-1) ?? ''
  const somar = (itens: { chave: string; valor: number }[]) => {
    const somas = new Map<string, number>()
    for (const i of itens) somas.set(i.chave, (somas.get(i.chave) ?? 0) + i.valor)
    return [...somas].sort(([a], [b]) => (a < b ? -1 : 1)).map(([quando, valor]) => ({ quando, valor }))
  }
  const dias = somar(fontes.flatMap(f => f.dias.map(d => ({ chave: d.data, valor: d.valor })))).filter(d => d.quando >= inicio).slice(-DIAS_GUARDADOS)
  const meses = somar(fontes.flatMap(f => f.meses.map(m => ({ chave: m.mes, valor: m.valor })))).slice(-12)
  if (dias.length === 0) return null
  const desde = (prefixo: string) => meses.filter(m => m.quando.startsWith(prefixo)).reduce((s, m) => s + m.valor, 0)
  return { vale: fontes.reduce((s, f) => s + f.vale, 0), dia: dias.at(-1)!, mes: desde(hoje.slice(0, 7)), ano: desde(hoje.slice(0, 4)), dias, meses }
}

/** Recomeça a conta do zero no início do período. */
export function rentabilidadeDesde(r: Rentabilidade, periodo: PeriodoRentabilidade): Rentabilidade {
  const hoje = new Date(`${r.datas.at(-1)}T12:00:00Z`)
  const inicio = new Date(hoje)
  if (periodo === 'ano') inicio.setUTCFullYear(hoje.getUTCFullYear() - 1, 11, 31)
  else {
    const dia = hoje.getUTCDate()
    inicio.setUTCMonth(hoje.getUTCMonth() - { '1m': 1, '6m': 6, '12m': 12 }[periodo])
    // 31 de março menos um mês cairia em março de novo.
    if (inicio.getUTCDate() !== dia) inicio.setUTCDate(0)
  }
  const i = Math.max(0, r.datas.findLastIndex(d => d <= inicio.toISOString().slice(0, 10)))
  const base = (v: number[]) => v.slice(i).map(n => ((1 + n / 100) / (1 + v[i] / 100) - 1) * 100)
  return { datas: r.datas.slice(i), carteira: base(r.carteira), cdi: base(r.cdi), ganho: r.ganho.slice(i).map(n => n - r.ganho[i]), vale: r.vale }
}

/** `pct` null quando não se sabe sobre quanto rendeu. */
export interface GanhoDetalhado { valor: number; pct: number | null }
/** Um ativo da bolsa ou uma aplicação de renda fixa, com os mesmos números. null: ainda não se sabe. */
export interface AtivoDetalhado {
  id: string; nome: string; detalhe: string; link: string
  valor: number | null
  /** A que dia se refere o ganho do dia. */
  data: string | null
  ganhos: { dia: GanhoDetalhado | null; mes: GanhoDetalhado | null; ano: GanhoDetalhado | null; total: GanhoDetalhado | null }
  desde: string | null
  dias: { data: string; valor: number }[]
  posicao?: Posicao; recebido?: number
  aplicacao?: Aplicacao
}
/** `dia`: o último pregão de `g`. Sem `g`, valem os preços gravados, que só dizem o dia e o total. */
export function detalharPosicao(p: Posicao, g: GanhosDoAtivo | undefined, dia: string | undefined): AtivoDetalhado {
  return {
    id: p.ticker, nome: p.ticker, detalhe: p.nome, link: `#/ativos/${p.ticker}`, valor: p.valor, data: g ? dia! : p.dataPreco,
    ganhos: { dia: g?.resumo.dia ?? (p.diaValor === null ? null : { valor: p.diaValor, pct: p.diaPct }), mes: g?.resumo.mes ?? null, ano: g?.resumo.ano ?? null,
      total: p.resultado === null ? null : { valor: p.resultado, pct: p.resultadoPct } },
    desde: g?.desde ?? null, dias: g?.dias.map(d => ({ data: d.data, valor: d.ganho.valor })) ?? [], posicao: p, recebido: g?.recebido,
  }
}
export function detalharAplicacao(a: Aplicacao): AtivoDetalhado {
  const ganho = (valor: number, qual: 'dia' | 'mes' | 'ano' | 'total') => (a.dia ? { valor, pct: a.pct?.[qual] ?? null } : null)
  return {
    id: a.id, nome: a.nome, detalhe: a.instituicao, link: '#/renda-fixa', valor: a.valor, data: a.dia, desde: a.desde, dias: a.dias, aplicacao: a,
    ganhos: { dia: ganho(a.ganhoDia, 'dia'), mes: ganho(a.ganhoMes, 'mes'), ano: ganho(a.ganhoAno, 'ano'), total: ganho(a.ganhoTotal, 'total') },
  }
}

export type OrdemDosAtivos = 'valor' | 'dia' | 'mes' | 'ano' | 'total' | 'nome'
/** Do maior para o menor, em reais. O que não se sabe fica no fim. */
export function ordenarAtivos(ativos: AtivoDetalhado[], por: OrdemDosAtivos) {
  if (por === 'nome') return [...ativos].sort((a, b) => a.nome.localeCompare(b.nome))
  const chave = (a: AtivoDetalhado) => (por === 'valor' ? a.valor : a.ganhos[por]?.valor) ?? -Infinity
  return [...ativos].sort((a, b) => chave(b) - chave(a) || a.nome.localeCompare(b.nome))
}
