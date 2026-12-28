import type { Posicao } from '../../domain/modelos.ts'
import { pct, useDinheiro } from '../formatters/formato.ts'

/** Lucro à direita do meio, prejuízo à esquerda. */
export function BarrasResultado({ posicoes }: { posicoes: Posicao[] }) {
  const { comSinal } = useDinheiro()
  const l = posicoes.filter(p => p.resultadoPct !== null).sort((a, b) => b.resultadoPct! - a.resultadoPct!)
  const maior = Math.max(...l.map(p => Math.abs(p.resultadoPct!)), 0.01)
  return (
    <ul className="divergente">
      {l.map(p => {
        const n = p.resultadoPct!
        return (
          <li key={p.ticker}>
            <a href={`#/ativos/${p.ticker}`}>{p.ticker}</a>
            <span className="trilho"><i className={n >= 0 ? 'alta' : 'queda'} style={{ width: `${(Math.abs(n) / maior) * 50}%`, [n >= 0 ? 'left' : 'right']: '50%' }} /></span>
            <span className="num">{pct(n, 1)}<small>{comSinal(p.resultado!)}</small></span>
          </li>
        )
      })}
    </ul>
  )
}
