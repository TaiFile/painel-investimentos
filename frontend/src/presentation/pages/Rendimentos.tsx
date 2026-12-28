import { useState } from 'react'
import type { Acoes } from '../../application/usePainel.ts'
import type { Posicao, Provento } from '../../domain/modelos.ts'
import { hojeEmSaoPaulo, juntarLancamentos, proventosPorMes } from '../../domain/regras.ts'
import { Cartao } from '../components/Cartao.tsx'
import { ListaLancamentos } from '../components/ListaLancamentos.tsx'
import { NovoRendimento } from '../components/NovoRendimento.tsx'
import { mesCurto, mesLongo, useDinheiro } from '../formatters/formato.ts'

export function Rendimentos({ proventos, posicoes, acoes }: { proventos: Provento[]; posicoes: Posicao[]; acoes: Acoes }) {
  const [novo, setNovo] = useState(false)
  const [foco, setFoco] = useState<string | null>(null)
  const { reais } = useDinheiro()
  const meses = proventosPorMes(proventos, hojeEmSaoPaulo())
  const maior = Math.max(...meses.map(m => m.valor), 0.01)
  const soma = meses.reduce((s, m) => s + m.valor, 0)
  const sel = meses.find(m => m.mes === foco)

  return (
    <div className="pilha">
      <section className="cartao">
        <div className="topo-patrimonio">
          <div>
            <h2>Recebido em 12 meses</h2>
            <p className="total">{reais(soma)}</p>
            <p className="no-dia">{sel ? <>{mesLongo(sel.mes)}: {reais(sel.valor)}</> : <span className="suave">Média de {reais(soma / 12)} por mês</span>}</p>
          </div>
          <button className="botao discreto" onClick={() => setNovo(true)} disabled={posicoes.length === 0}>Registrar rendimento</button>
        </div>
        <ul className="colunas-mes" onPointerLeave={() => setFoco(null)}>
          {meses.map(m => (
            <li key={m.mes}>
              <button onPointerEnter={() => setFoco(m.mes)} onFocus={() => setFoco(m.mes)} onClick={() => setFoco(m.mes)} aria-label={`${mesLongo(m.mes)}: ${reais(m.valor)}`}>
                <i style={{ height: m.valor ? `${Math.max(4, (m.valor / maior) * 100)}%` : 0 }} />
              </button>
              <span>{mesCurto(m.mes)}</span>
            </li>
          ))}
        </ul>
      </section>
      <Cartao titulo="Histórico"><ListaLancamentos lancamentos={juntarLancamentos([], proventos)} acoes={acoes} /></Cartao>
      {novo && <NovoRendimento tickers={posicoes.map(p => p.ticker).sort()} registrar={acoes.registrarProvento} aoFechar={() => setNovo(false)} />}
    </div>
  )
}
