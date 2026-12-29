import type { Focus, Taxas } from './modelos.ts'

const MES = (365.25 / 12) * 86_400_000
/** O CDI costuma ficar 0,10 ponto abaixo da Selic. Usado só se a taxa do CDI não vier. */
const DIFERENCA_CDI = 0.1

/**
 * CDI e IPCA esperados em cada mês, em % ao ano, para um dinheiro aplicado hoje por `meses`.
 * Selic: vai em linha reta da taxa de hoje até a mediana do Focus para o fim de cada ano.
 * IPCA: cada mês usa a mediana do seu ano. Depois do último ano do Focus, repete a última.
 */
export function projetarFocus(focus: Focus, taxas: Taxas | null, hoje: string, meses: number) {
  const inicio = Date.parse(hoje)
  const futuras = focus.selic.map(p => ({ t: Date.parse(`${p.ano}-12-31`), v: p.valor })).filter(p => p.t > inicio)
  const caminho = [{ t: inicio, v: taxas?.selic ?? futuras[0]?.v ?? focus.selic.at(-1)!.valor }, ...futuras]
  const selicEm = (t: number) => {
    const k = caminho.findIndex(p => p.t >= t)
    if (k <= 0) return k === 0 ? caminho[0].v : caminho.at(-1)!.v
    const [a, b] = [caminho[k - 1], caminho[k]]
    return a.v + ((b.v - a.v) * (t - a.t)) / (b.t - a.t)
  }
  const ipcaEm = (ano: number) => (focus.ipca.find(p => p.ano >= ano) ?? focus.ipca.at(-1)!).valor
  const diferenca = taxas?.selic != null && taxas.cdi != null ? taxas.selic - taxas.cdi : DIFERENCA_CDI

  const meios = Array.from({ length: meses }, (_, m) => inicio + (m + 0.5) * MES)
  return { cdi: meios.map(t => selicEm(t) - diferenca), ipca: meios.map(t => ipcaEm(new Date(t).getUTCFullYear())) }
}
