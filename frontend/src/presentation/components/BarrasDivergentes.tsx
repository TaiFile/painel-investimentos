import { pct } from '../formatters/formato.ts'
import { Variacao } from './Variacao.tsx'

/** Uma barra por item: ganhos para a direita, perdas para a esquerda. */
export function BarrasDivergentes({ itens }: { itens: { nome: string; pct: number; link?: string; detalhe?: string }[] }) {
  const maior = Math.max(...itens.map(i => Math.abs(i.pct)), 0.01)
  return (
    <ul className="divergentes">
      {itens.map(i => (
        <li key={i.nome}>
          {i.link ? <a href={i.link}>{i.nome}</a> : <span>{i.nome}</span>}
          <span className="trilho"><i className={i.pct < 0 ? 'perda' : ''} style={{ width: `${(Math.abs(i.pct) / maior) * 50}%` }} /></span>
          <span className="num"><Variacao n={i.pct}>{pct(i.pct, 1)}</Variacao>{i.detalhe && <small>{i.detalhe}</small>}</span>
        </li>
      ))}
    </ul>
  )
}
