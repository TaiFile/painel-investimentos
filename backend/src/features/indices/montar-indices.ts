import { type Ponto, somarDias } from './leitores.ts'

export const PERIODOS = { '6m': 6, '1a': 12, '5a': 60, '10a': 120 } as const
export type Periodo = keyof typeof PERIODOS
const MAX_PONTOS = 120

export function mesesAntes(data: string, meses: number) {
  const [a, m, d] = data.split('-').map(Number)
  const ultimoDia = new Date(Date.UTC(a, m - meses, 0)).getUTCDate()
  return new Date(Date.UTC(a, m - 1 - meses, Math.min(d, ultimoDia))).toISOString().slice(0, 10)
}

/** Datas iguais para todos, para os gráficos ficarem lado a lado. A última é sempre hoje. */
export function datasDoPeriodo(hoje: string, periodo: Periodo) {
  const inicio = mesesAntes(hoje, PERIODOS[periodo])
  const dias = Math.round((Date.parse(hoje) - Date.parse(inicio)) / 86_400_000)
  const passos = Math.min(dias, MAX_PONTOS)
  return Array.from({ length: passos + 1 }, (_, i) => somarDias(inicio, Math.round((dias * i) / passos)))
}

/** Quanto rendeu, em %, desde o começo do período. */
export function rendimentoNoPeriodo(pontos: Ponto[], datas: string[]) {
  const [primeira, ultima] = [pontos[0][0], pontos.at(-1)![0]]
  // Fim de semana e feriado atrasam o primeiro preço em alguns dias. Mais que isso, faltam dados.
  const completo = primeira <= somarDias(datas[0], 10)
  let i = 0
  const niveis = datas.map((d, n) => {
    if (d < primeira) return n === 0 && completo ? pontos[0][1] : null
    while (i + 1 < pontos.length && pontos[i + 1][0] <= d) i++
    return pontos[i][1]
  })
  const base = niveis.find(n => n !== null)
  if (!base) return null
  // Depois do último dado (o IPCA sai com atraso), a linha para em vez de seguir reta.
  const fim = datas.findIndex(d => d >= ultima)
  const valores = niveis.map((n, k) => (n === null || (fim >= 0 && k > fim && datas[k] > somarDias(ultima, 7)) ? null : (n / base - 1) * 100))
  return { valores, variacaoPct: (pontos.at(-1)![1] / base - 1) * 100, desde: completo ? null : primeira }
}
