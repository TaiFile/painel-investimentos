// Cada função transforma a resposta de uma fonte em pontos [data, nível], do mais antigo ao mais novo.
export type Ponto = [data: string, nivel: number]

const iso = (segundos: number) => new Date(segundos * 1000).toISOString().slice(0, 10)
export const somarDias = (data: string, dias: number) => new Date(Date.parse(data) + dias * 86_400_000).toISOString().slice(0, 10)
const semPontos = () => new Error('a resposta veio sem dados')

/** Banco Central (SGS): [{ data: "01/11/2026", valor: "0.36" }] */
export function lerSgs(texto: string): Ponto[] {
  const linhas = JSON.parse(texto) as { data: string; valor: string }[]
  const pontos = linhas.map(l => [l.data.split('/').reverse().join('-'), Number(l.valor)] as Ponto).filter(p => Number.isFinite(p[1]))
  if (!pontos.length) throw semPontos()
  return pontos
}

const fimDoMes = (data: string) => new Date(Date.UTC(+data.slice(0, 4), +data.slice(5, 7), 0)).toISOString().slice(0, 10)

/** Transforma taxas (% ao dia ou ao mês) no valor de R$ 100 que rendessem essa taxa. */
export function acumular(taxas: Ponto[], cada: 'dia' | 'mes'): Ponto[] {
  let nivel = 100
  return [
    [somarDias(taxas[0][0], -1), nivel],
    ...taxas.map(([data, taxa]): Ponto => [cada === 'mes' ? fimDoMes(data) : data, nivel *= 1 + taxa / 100]),
  ]
}

interface GraficoYahoo {
  chart: { result: null | {
    meta: { gmtoffset: number }
    timestamp?: number[]
    indicators: { quote: { close?: (number | null)[] }[]; adjclose?: { adjclose?: (number | null)[] }[] }
  }[] }
}
/** Yahoo Finance. Usa o preço ajustado, que já considera dividendos e desdobramentos. */
export function lerYahoo(texto: string): Ponto[] {
  const r = (JSON.parse(texto) as GraficoYahoo).chart.result?.[0]
  const precos = r?.indicators.adjclose?.[0]?.adjclose ?? r?.indicators.quote[0]?.close ?? []
  const porDia = new Map<string, number>()
  r?.timestamp?.forEach((t, i) => { const p = precos[i]; if (p && p > 0) porDia.set(iso(t + r.meta.gmtoffset), p) })
  if (!porDia.size) throw semPontos()
  return [...porDia]
}

/** Mercado Bitcoin: velas semanais para o passado e diárias para o último ano. */
export function lerMercadoBitcoin(semanal: string, diario: string, hoje: string): Ponto[] {
  const ler = (texto: string, diasAteFechar: number) => {
    const v = JSON.parse(texto) as { t: number[]; c: string[] }
    return v.t.map((t, i): Ponto => [somarDias(iso(t), diasAteFechar), Number(v.c[i])]).filter(p => p[1] > 0)
  }
  const dias = ler(diario, 0)
  if (!dias.length) throw semPontos()
  // A data da vela é a da abertura; o preço de fechamento da semana é de 6 dias depois.
  return [...ler(semanal, 6).filter(p => p[0] < dias[0][0]), ...dias.filter(p => p[0] <= hoje)]
}
