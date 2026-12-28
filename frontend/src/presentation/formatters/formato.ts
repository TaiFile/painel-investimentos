import { createContext, useContext } from 'react'

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 8 })
const pct2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const pct1 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

const sinal = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '')

export const qtd = (n: number) => numero.format(n)
export const preco = (n: number) => moeda.format(n)
export const pct = (n: number, casas: 1 | 2 = 2) => `${sinal(n)}${(casas === 1 ? pct1 : pct2).format(Math.abs(n))}%`
export const parte = (n: number) => `${Math.round(n)}%`

const comoData = (iso: string) => new Date(`${iso}T12:00:00`)
export const dataLonga = (iso: string) => comoData(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
export const dataCurta = (iso: string) => comoData(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
export const dataCheia = (iso: string) => comoData(iso).toLocaleDateString('pt-BR')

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
