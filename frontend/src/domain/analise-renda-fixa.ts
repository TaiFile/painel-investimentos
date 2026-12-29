// O que está por trás do resultado da comparação. Aqui só há fatos; quem escreve o texto é a tela.
import { type Cenario, evolucao, liquidoNoFim, mediaAoAno, type RendaFixa } from './calculadoras.ts'

type ComId = RendaFixa & { id: number }

const mover = (taxas: number[], pontos: number) => taxas.map(t => Math.max(0, t + pontos))
export const mudarCenario = (c: Cenario, juros: number, inflacao: number): Cenario => ({ ...c, cdi: mover(c.cdi, juros), ipca: mover(c.ipca, inflacao) })

function vencedor(lista: ComId[], c: Cenario) {
  let [id, maior] = [lista[0].id, -Infinity]
  for (const i of lista) { const l = liquidoNoFim(i, c); if (l > maior + 0.005) [id, maior] = [i.id, l] }
  return id
}

/** Quem estaria na frente em cada trecho do prazo, para quem sair antes. */
export function liderancas(lista: ComId[], c: Cenario) {
  const linhas = lista.map(i => ({ id: i.id, valores: evolucao(i, c) }))
  const trechos: { id: number; de: number; ate: number }[] = []
  for (let m = 1; m <= c.meses; m++) {
    const lider = linhas.reduce((a, b) => (b.valores[m] > a.valores[m] + 0.005 ? b : a)).id
    const ultimo = trechos.at(-1)
    if (ultimo?.id === lider) ultimo.ate = m
    else trechos.push({ id: lider, de: m, ate: m })
  }
  return trechos
}

export function testarCenarios(lista: ComId[], c: Cenario) {
  return [
    { nome: 'Como previsto', juros: 0, inflacao: 0 },
    { nome: 'Juros 2 pontos maiores', juros: 2, inflacao: 0 },
    { nome: 'Juros 2 pontos menores', juros: -2, inflacao: 0 },
    { nome: 'Inflação 2 pontos maior', juros: 0, inflacao: 2 },
  ].map(({ nome, juros, inflacao }) => {
    const novo = mudarCenario(c, juros, inflacao)
    return { nome, vencedor: vencedor(lista, novo), liquidos: new Map(lista.map(i => [i.id, liquidoNoFim(i, novo)])) }
  })
}

/** A menor mudança nos juros ou na inflação que troca o primeiro lugar. null se nem LIMITE pontos trocam. */
export const LIMITE_DE_VIRADA = 6
export function pontoDeVirada(lista: ComId[], c: Cenario, qual: 'juros' | 'inflacao') {
  const atual = vencedor(lista, c)
  for (let passo = 0.25; passo <= LIMITE_DE_VIRADA; passo += 0.25) {
    for (const p of [-passo, passo]) {
      const novo = qual === 'juros' ? mudarCenario(c, p, 0) : mudarCenario(c, 0, p)
      const id = vencedor(lista, novo)
      if (id !== atual) return { id, pontos: p, media: mediaAoAno(qual === 'juros' ? novo.cdi : novo.ipca) }
    }
  }
  return null
}

export type Garantia = 'fgc' | 'tesouro' | 'sem' | 'desconhecida'
/** Pelo nome que a pessoa deu. Se não der para saber, não arrisca. */
export function garantiaPeloNome(nome: string): Garantia {
  const n = nome.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  if (/\b(cri|cra|lig|debentures?|letra financeira)\b/.test(n)) return 'sem'
  if (/\btesouro\b/.test(n)) return 'tesouro'
  return /\b(cdbs?|rdbs?|lcis?|lcas?|lcds?|poupanca)\b/.test(n) ? 'fgc' : 'desconhecida'
}
export const temCarencia = (nome: string) => /\b(lcis?|lcas?)\b/i.test(nome)
