import type { Posicao } from '../../domain/modelos.ts'
import { concentracao, extremos } from '../../domain/regras.ts'
import { decimal, parte, pct, useDinheiro } from '../formatters/formato.ts'
import { Cartao } from './Cartao.tsx'
import { Variacao } from './Variacao.tsx'

/** Os que mais somaram e mais tiraram desde a compra, e o quanto a carteira depende do maior. */
export function CartaoContribuicao({ posicoes }: { posicoes: Posicao[] }) {
  const { reais, comSinal } = useDinheiro()
  const c = concentracao(posicoes)
  return (
    <Cartao titulo="Quem ajudou e quem atrapalhou">
      <ul className="versus">
        {extremos(posicoes).map(p => (
          <li key={p.ticker}>
            <a href={`#/ativos/${p.ticker}`}>{p.ticker}</a>
            <span className="num"><b><Variacao n={p.resultado!}>{comSinal(p.resultado!)}</Variacao></b> <span className="suave">({pct(p.resultadoPct!, 1)})</span></span>
          </li>
        ))}
      </ul>
      {c && c.quantidade > 1 && <p className="suave"><b>{parte(c.pesoMaior * 100)}</b> do dinheiro está em {c.maior.ticker}. Se ele cair 10%, você perde {reais(c.maior.valor! * 0.1)}, ou {decimal(c.pesoMaior * 10, 1)}% da carteira.</p>}
    </Cartao>
  )
}
