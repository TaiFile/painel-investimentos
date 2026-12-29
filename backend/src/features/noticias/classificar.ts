import type { ItemRss } from './ler-rss.ts'

export type Tema = 'brasil' | 'bitcoin'

const simples = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const BITCOIN = /\b(bitcoin|btc)\b/
const INVESTIMENTO = /\b(mercados?|onde investir|investi\w*|economia|financas|acoes|acao|bolsa|b3|ibovespa|dividendos?|jcp|renda fixa|renda variavel|tesouro|cdb|lci|lca|debentures?|selic|juros|copom|banco central|inflacao|ipca|dolar|cambio|fiis?|fundos?|fundos? imobiliarios?|etfs?|balancos?|ipo)\b/
/** Categorias que tiram a notícia do Brasil ou do assunto. */
const FORA = /^(mundo|global|internacional|politica|esportes?|futebol|entretenimento|turismo|consumo|saude|carreira|the wall street journal|bloomberg|(d?os )?eua|estados unidos|wall street|china|europa|asia|argentina|chile|mexico|cuba|venezuela|russia|ucrania|israel|ira|japao|india|reino unido|alemanha|franca)$/

/** Decide se a notícia entra e em qual aba. null quando não é de investimento no Brasil nem de bitcoin. */
export function classificar(i: ItemRss, soCripto: boolean): Tema | null {
  const titulo = simples(i.titulo)
  const categorias = i.categorias.map(simples)
  if (BITCOIN.test(titulo) || categorias.some(c => c === 'bitcoin' || c === 'btc')) return 'bitcoin'
  if (soCripto || categorias.some(c => FORA.test(c))) return null
  return INVESTIMENTO.test(titulo) || categorias.some(c => INVESTIMENTO.test(c)) ? 'brasil' : null
}
