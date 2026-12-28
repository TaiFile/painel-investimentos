/** Letras do código no lugar do logo da empresa. */
export function Monograma({ ticker }: { ticker: string }) {
  return <span className="monograma" aria-hidden="true">{ticker.slice(0, 2)}</span>
}
