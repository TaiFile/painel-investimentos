import type { Posicao } from '../../domain/modelos.ts'
import { pct, useDinheiro } from '../formatters/formato.ts'
import { Cartao } from './Cartao.tsx'
import { Monograma } from './Monograma.tsx'
import { Variacao } from './Variacao.tsx'

/** Quem mais somou ou tirou dinheiro no dia, não só quem mais variou. */
export function DestaquesDoDia({ posicoes }: { posicoes: Posicao[] }) {
  const { comSinal } = useDinheiro()
  const l = posicoes.filter(p => p.diaValor).sort((a, b) => Math.abs(b.diaValor!) - Math.abs(a.diaValor!)).slice(0, 4)
  return (
    <Cartao titulo="Quem mais mexeu no dia">
      {l.length === 0 ? <p className="suave">Nenhum ativo variou neste dia.</p> : (
        <ul className="movimentos">
          {l.map(p => (
            <li key={p.ticker}><a className="ativo" href={`#/ativos/${p.ticker}`}><Monograma ticker={p.ticker} /><b>{p.ticker}</b></a>
              <span className="num"><Variacao n={p.diaValor!}>{comSinal(p.diaValor!)}</Variacao><small>{pct(p.diaPct!)}</small></span></li>
          ))}
        </ul>
      )}
    </Cartao>
  )
}
