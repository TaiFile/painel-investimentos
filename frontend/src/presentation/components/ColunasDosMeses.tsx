import { useState } from 'react'
import type { ResumoDoMes } from '../../domain/modelos.ts'
import { mesCurto, mesLongo, useDinheiro } from '../formatters/formato.ts'

const SERIES = [{ campo: 'entrou', nome: 'Entrou' }, { campo: 'gastou', nome: 'Gastou' }, { campo: 'guardou', nome: 'Guardou' }] as const

/** Três colunas por mês. Clicar abre o mês. */
export function ColunasDosMeses({ meses, atual, abrir }: { meses: ResumoDoMes[]; atual: string; abrir: (mes: string) => void }) {
  const [foco, setFoco] = useState<string | null>(null)
  const { reais } = useDinheiro()
  const maior = Math.max(1, ...meses.flatMap(m => SERIES.map(s => m[s.campo])))
  const sel = meses.find(m => m.mes === (foco ?? atual))
  return (
    <div className="secao">
      <p className="leitura leitura-series" aria-live="polite">
        {sel && <><span>{mesLongo(sel.mes)}</span>{SERIES.map(s => <span key={s.campo}><i className={s.campo} />{s.nome} <b>{reais(sel[s.campo])}</b></span>)}</>}
      </p>
      <ul className="colunas-meses" onPointerLeave={() => setFoco(null)}>
        {meses.map(m => (
          <li key={m.mes}>
            <button aria-pressed={m.mes === atual} onPointerEnter={() => setFoco(m.mes)} onFocus={() => setFoco(m.mes)} onBlur={() => setFoco(null)} onClick={() => abrir(m.mes)}
              aria-label={`${mesLongo(m.mes)}: ${SERIES.map(s => `${s.nome.toLowerCase()} ${reais(m[s.campo])}`).join(', ')}`}>
              {SERIES.map(s => <i key={s.campo} className={s.campo} style={{ height: `${(Math.max(0, m[s.campo]) / maior) * 100}%` }} />)}
            </button>
            <span>{mesCurto(m.mes)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
