import { useState } from 'react'
import { dataCurta, useDinheiro } from '../formatters/formato.ts'

/** O ganho de cada dia, pequeno, para caber em um cartão. Passar o dedo ou o mouse mostra o valor. */
export function MiniColunas({ dias }: { dias: { data: string; valor: number }[] }) {
  const [foco, setFoco] = useState<number | null>(null)
  const { comSinal } = useDinheiro()
  if (dias.length < 2) return <p className="mini-legenda">O gráfico aparece a partir do segundo dia.</p>
  const v = dias.map(d => d.valor)
  const [maior, menor] = [Math.max(0, ...v), Math.min(0, ...v)]
  const faixa = maior - menor || 1
  const sel = foco === null ? null : dias[foco]
  const altas = v.filter(n => n > 0).length
  return (
    <div>
      <div className="mini-colunas" role="img" aria-label={`Ganho de cada dia, de ${dataCurta(dias[0].data)} a ${dataCurta(dias.at(-1)!.data)}: ${altas} dias de alta em ${v.length}.`}
        onPointerMove={e => { const r = e.currentTarget.getBoundingClientRect(); setFoco(Math.max(0, Math.min(v.length - 1, Math.floor(((e.clientX - r.left) / r.width) * v.length)))) }}
        onPointerLeave={() => setFoco(null)}>
        {dias.map((d, i) => <span key={d.data} className={i === foco ? 'foco' : ''}>
          <i className={d.valor < 0 ? 'perda' : ''} style={{ top: `${((maior - Math.max(0, d.valor)) / faixa) * 100}%`, height: `${(Math.abs(d.valor) / faixa) * 100}%` }} /></span>)}
      </div>
      <p className="mini-legenda">{sel ? <>{dataCurta(sel.data)}: <b>{comSinal(sel.valor)}</b></> : `Ganho por dia, nos últimos ${v.length} dias`}</p>
    </div>
  )
}
