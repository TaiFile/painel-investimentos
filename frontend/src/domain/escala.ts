export interface Escala { posicao: (n: number) => number; marcas: number[]; proporcional: boolean }

/** De 0 (embaixo) a 1 (em cima), para rendimentos em %. */
export function escalaDeRendimento(valores: number[]): Escala {
  const [min, max] = [Math.min(0, ...valores), Math.max(0, ...valores)]
  const [a, b] = [1 + min / 100, 1 + max / 100]
  // Quando um rende muito mais que os outros, a escala comum esmaga o resto no chão.
  const proporcional = a > 0 && b / a > 6
  if (proporcional) {
    const [la, lb] = [Math.log(a), Math.log(b)]
    const folga = (lb - la) * 0.05
    const fatores = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].filter(f => f >= a && f <= b)
    const pular = Math.ceil(fatores.length / 5)
    const um = fatores.indexOf(1)
    return {
      proporcional, marcas: fatores.filter((_, i) => (i - um) % pular === 0).map(f => (f - 1) * 100),
      posicao: n => (Math.log(1 + n / 100) - la + folga) / (lb - la + 2 * folga),
    }
  }
  return escalaComum(valores)
}

/** Régua de sempre, com o zero e marcas redondas. */
export function escalaComum(valores: number[]): Escala {
  const [min, max] = [Math.min(0, ...valores), Math.max(0, ...valores)]
  const bruto = (max - min || 1) / 4
  const casa = 10 ** Math.floor(Math.log10(bruto))
  const passo = [1, 2, 5, 10].map(m => m * casa).find(p => p >= bruto)!
  const marcas: number[] = []
  for (let k = Math.ceil(min / passo - 1e-9); k * passo <= max + passo * 1e-9; k++) marcas.push(k * passo + 0)
  const folga = (max - min || 1) * 0.05
  return { proporcional: false, marcas, posicao: n => (n - min + folga) / (max - min + 2 * folga || 1) }
}

/** Afasta rótulos que ficariam um em cima do outro, mantendo a ordem. */
export function afastar(alturas: number[], minimo: number, limite: number) {
  const ordem = alturas.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y)
  for (let k = 1; k < ordem.length; k++) ordem[k].y = Math.max(ordem[k].y, ordem[k - 1].y + minimo)
  const sobra = (ordem.at(-1)?.y ?? 0) - limite
  if (sobra > 0) {
    ordem.at(-1)!.y = limite
    for (let k = ordem.length - 2; k >= 0; k--) ordem[k].y = Math.min(ordem[k].y, ordem[k + 1].y - minimo)
  }
  const r: number[] = []
  for (const { y, i } of ordem) r[i] = y
  return r
}
