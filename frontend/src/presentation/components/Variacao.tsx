/** Sinal, seta e cor juntos: a cor nunca carrega a informação sozinha. */
export function Variacao({ n, children }: { n: number; children: React.ReactNode }) {
  const tom = n > 0 ? 'alta' : n < 0 ? 'queda' : 'neutro'
  return (
    <span className={`variacao ${tom}`}>
      {n !== 0 && <svg viewBox="0 0 10 10" aria-hidden="true"><path d={n > 0 ? 'M5 1.5 9 8.5H1z' : 'M5 8.5 1 1.5h8z'} /></svg>}
      {children}
    </span>
  )
}
