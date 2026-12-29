import { useState } from 'react'
import type { Operacao, Provento } from '../../domain/modelos.ts'
import { hojeEmSaoPaulo, mesesDesde, proventosPorMes } from '../../domain/regras.ts'
import { mesCurto, mesLongo, useDinheiro } from '../formatters/formato.ts'
import { Cartao } from './Cartao.tsx'

export function CartaoRenda({ proventos, operacoes }: { proventos: Provento[]; operacoes: Operacao[] }) {
  const [foco, setFoco] = useState<string | null>(null)
  const { reais } = useDinheiro()
  const hoje = hojeEmSaoPaulo()
  const meses = proventosPorMes(proventos, hoje)
  const soma = meses.reduce((s, m) => s + m.valor, 0)
  const maior = Math.max(...meses.map(m => m.valor), 0.01)
  // Quem começou há 3 meses divide por 3, não por 12.
  const quantos = Math.min(12, mesesDesde(operacoes.map(o => o.data).sort()[0] ?? hoje, hoje))
  const sel = meses.find(m => m.mes === foco)
  return (
    <Cartao titulo="Quanto pinga por mês" acao={<a className="mais" href="#/movimentacoes">Histórico</a>}>
      <p className="destaque">{reais(soma / quantos)}</p>
      <p className="suave">{sel ? `${mesLongo(sel.mes)}: ${reais(sel.valor)}` : `${reais(soma)} em ${quantos === 1 ? '1 mês' : `${quantos} meses`}`}</p>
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
