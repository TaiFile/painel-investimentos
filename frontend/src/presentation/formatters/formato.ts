import { createContext, useContext } from 'react'
import type { Aplicacao } from '../../domain/modelos.ts'

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 8 })
const pct2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const pct1 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

const sinal = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '')

export const qtd = (n: number) => numero.format(n)
export const preco = (n: number) => moeda.format(n)
/** Preços altos, como o do bitcoin, dispensam centavos. */
export const precoCurto = (n: number) => (n >= 10_000 ? inteiro.format(n) : moeda.format(n))
export const mesDe = (iso: string) => comoData(iso).toLocaleDateString('pt-BR', { month: 'long' })
export const pct = (n: number, casas: 1 | 2 = 2) => `${sinal(n)}${(casas === 1 ? pct1 : pct2).format(Math.abs(n))}%`
export const decimal = (n: number, casas: 0 | 1 | 2 = 2) => n.toLocaleString('pt-BR', { maximumFractionDigits: casas })
export const pontos = (n: number) => decimal(n, 0)
export const pctEixo = (n: number) => `${sinal(Math.abs(n) < 1e-9 ? 0 : n)}${decimal(Math.abs(n), 1)}%`
const inteiro = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
export const reaisInteiros = (n: number) => inteiro.format(n)
export const precoComSinal = (n: number) => `${sinal(Math.round(n * 100))}${moeda.format(Math.abs(n))}`
export const reaisComSinal = (n: number) => `${sinal(Math.round(n))}${inteiro.format(Math.abs(n))}`
export const parte = (n: number) => `${Math.round(n)}%`

const comoData = (iso: string) => new Date(`${iso}T12:00:00`)
export const dataLonga = (iso: string) => comoData(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
export const dataCurta = (iso: string) => comoData(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
export const mesAno = (iso: string) => comoData(iso).toLocaleDateString('pt-BR', { month: '2-digit', year: 'numeric' })
export function haQuantoTempo(iso: string, agora = Date.now()) {
  const min = Math.max(0, Math.floor((agora - Date.parse(iso)) / 60_000))
  if (min < 60) return min < 2 ? 'agora há pouco' : `há ${min} minutos`
  const h = Math.floor(min / 60)
  if (h < 24) return h === 1 ? 'há 1 hora' : `há ${h} horas`
  return h < 48 ? 'há 1 dia' : `há ${Math.floor(h / 24)} dias`
}
/** Quando algo aconteceu, no horário do Brasil: "hoje às 18:42", "ontem às 09:10" ou "em 23/12/2026 às 18:42". */
export function quandoFoi(iso: string, agora = Date.now()) {
  const fuso = { timeZone: 'America/Sao_Paulo' }
  const dia = (t: number) => new Date(t).toLocaleDateString('pt-BR', fuso)
  const quando = Date.parse(iso)
  const hora = new Date(quando).toLocaleTimeString('pt-BR', { ...fuso, hour: '2-digit', minute: '2-digit' })
  const hoje = dia(quando) === dia(agora)
  return { hoje, texto: `${hoje ? 'hoje' : dia(quando) === dia(agora - 864e5) ? 'ontem' : `em ${dia(quando)}`} às ${hora}` }
}
export const dataCheia = (iso: string) => comoData(iso).toLocaleDateString('pt-BR')

const taxaDoCofrinho = (t: { percentual: number; limite: number | null }) => `${decimal(t.percentual)}% do CDI${t.limite === null ? '' : ` até ${moeda.format(t.limite)}`}`
/** Quanto a aplicação rende hoje. null quando o banco não informa. */
export function taxaDe(a: Aplicacao, hoje: string) {
  if (a.percentualCdi === null) return a.taxa
  const atual = a.taxas.filter(t => !t.desde || t.desde <= hoje).at(-1)
  return atual ? taxaDoCofrinho(atual) : `${decimal(a.percentualCdi)}% do CDI, suposto`
}
/** As taxas que a pessoa já informou e que ainda vão começar. */
export const proximasTaxas = (a: Aplicacao, hoje: string) => a.taxas.filter(t => t.desde && t.desde > hoje).map(t => `${taxaDoCofrinho(t)} a partir de ${dataCheia(t.desde!)}`)

/** Com os valores escondidos, somas em reais viram pontos. Preço de mercado e % continuam. */
export const ValoresEscondidos = createContext(false)
export function useDinheiro() {
  const escondido = useContext(ValoresEscondidos)
  return {
    escondido,
    reais: (n: number) => (escondido ? 'R$ ••••' : moeda.format(n)),
    comSinal: (n: number) => (escondido ? 'R$ ••••' : `${sinal(n)}${moeda.format(Math.abs(n))}`),
  }
}

export const mesCurto = (chave: string) => comoData(`${chave}-01`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
export const mesLongo = (chave: string) => comoData(`${chave}-01`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
export const NOME_CLASSE = { 'ETF': 'ETFs', 'Ação': 'Ações', 'Fundo imobiliário': 'Fundos imobiliários' } as const
