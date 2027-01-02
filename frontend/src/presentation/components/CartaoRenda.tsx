import { useState } from 'react'
import type { Provento } from '../../domain/modelos.ts'
import { hojeEmSaoPaulo, proventosPorMes } from '../../domain/regras.ts'
import { mesCurto, mesLongo, useDinheiro } from '../formatters/formato.ts'
import { Cartao } from './Cartao.tsx'

/** O que já caiu na conta. Sem média: ações pagam em datas irregulares, e a média pareceria uma renda fixa. */
export function CartaoRenda({ proventos }: { proventos: Provento[] }) {
  const [foco, setFoco] = useState<string | null>(null)
  const { reais } = useDinheiro()
  const meses = proventosPorMes(proventos, hojeEmSaoPaulo())
  const soma = meses.reduce((s, m) => s + m.valor, 0)
  const maior = Math.max(...meses.map(m => m.valor), 0.01)
  const sel = meses.find(m => m.mes === foco)
  return (
    <Cartao titulo="Rendimentos recebidos" acao={<a className="mais" href="#/movimentacoes">Histórico</a>}>
      <p className="destaque">{reais(soma)}</p>
      <p className="suave">{sel ? `${mesLongo(sel.mes)}: ${reais(sel.valor)}` : 'nos últimos 12 meses'}</p>
      <ul className="colunas-mes" onPointerLeave={() => setFoco(null)}>
        {meses.map(m => (
          <li key={m.mes}>
            <button onPointerEnter={() => setFoco(m.mes)} onFocus={() => setFoco(m.mes)} onClick={() => setFoco(m.mes)} aria-label={`${mesLongo(m.mes)}: ${reais(m.valor)}`}>
              <i style={{ height: m.valor ? `${Math.max(6, (m.valor / maior) * 100)}%` : 0 }} />
            </button>
            <span>{mesCurto(m.mes)}</span>
          </li>
        ))}
      </ul>
    </Cartao>
  )
}
