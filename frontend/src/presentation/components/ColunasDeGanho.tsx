import { useState } from 'react'
import { dataCheia, dataCurta, mesCurto, mesLongo, pct, useDinheiro } from '../formatters/formato.ts'

export type Passo = 'dia' | 'mes'
/** `quando`: o dia ou o mês (AAAA-MM). `dias`: como chamar os dias, como "pregões". */
interface Props { passo: Passo; dias: string; itens: { quando: string; valor: number; pct?: number }[] }

/** Uma coluna por dia ou mês: ganhos para cima, perdas para baixo. */
export function ColunasDeGanho({ passo, dias, itens }: Props) {
  const [foco, setFoco] = useState<number | null>(null)
  const { comSinal } = useDinheiro()
  const nome = passo === 'dia' ? dataCheia : mesLongo
  const curto = passo === 'dia' ? dataCurta : mesCurto
  const v = itens.map(i => i.valor)
  const [maior, menor] = [Math.max(0, ...v), Math.min(0, ...v)]
  const faixa = maior - menor || 1
  const media = v.reduce((s, n) => s + n, 0) / v.length
  const sel = foco === null ? null : itens[foco]
  const periodo = v.length === 1 ? `no primeiro ${passo === 'dia' ? 'dia' : 'mês'}` : `nos últimos ${v.length} ${passo === 'dia' ? dias : 'meses'}`
  return (
    <>
      <p className="leitura" aria-live="polite">{sel
        ? <>{nome(sel.quando)}: <b>{comSinal(sel.valor)}</b>{sel.pct !== undefined && ` (${pct(sel.pct)})`}</>
        : <>Média de <b>{comSinal(media)}</b> por {passo === 'dia' ? 'dia' : 'mês'} {periodo}</>}</p>
      <ul className={`colunas-ganho ${passo}`} onPointerLeave={() => setFoco(null)}>
        {itens.map((x, i) => (
          <li key={x.quando}>
            <button onPointerEnter={() => setFoco(i)} onFocus={() => setFoco(i)} onClick={() => setFoco(i)} aria-label={`${nome(x.quando)}: ${comSinal(x.valor)}`}>
              <i className={x.valor < 0 ? 'perda' : ''} style={{ top: `${((maior - Math.max(0, x.valor)) / faixa) * 100}%`, height: `${(Math.abs(x.valor) / faixa) * 100}%` }} />
              <hr style={{ top: `${(maior / faixa) * 100}%` }} />
            </button>
            {passo === 'mes' && <span>{curto(x.quando)}</span>}
          </li>
        ))}
      </ul>
      {passo === 'dia' && <p className="pontas"><span>{curto(itens[0].quando)}</span>{itens.length > 1 && <span>{curto(itens.at(-1)!.quando)}</span>}</p>}
    </>
  )
}
