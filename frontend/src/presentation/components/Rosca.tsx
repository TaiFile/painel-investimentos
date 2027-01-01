import { type ReactNode, useState } from 'react'
import { parte, useDinheiro } from '../formatters/formato.ts'

const R = 70, VOLTA = 2 * Math.PI * R, MAXIMO = 8
export interface Fatia { nome: string; valor: number }
interface Props {
  /** Da maior para a menor. As que passam de oito viram "Outros". */
  fatias: Fatia[]
  descricao: string
  /** O que aparece no meio enquanto nenhuma fatia está em foco. */
  centro: (mostradas: number) => ReactNode
}

export function Rosca({ fatias, descricao, centro }: Props) {
  const [foco, setFoco] = useState<string | null>(null)
  const { reais } = useDinheiro()
  const itens = agrupar(fatias)
  const total = itens.reduce((s, i) => s + i.valor, 0)
  // Ordem alfabética na rosca: a cor de cada fatia não muda quando os pesos mudam.
  const coloridas = [...itens].sort((a, b) => a.nome.localeCompare(b.nome)).map((f, i) => ({ ...f, cor: `var(--serie-${i + 1})` }))
  const arcos = coloridas.map((f, i) => ({
    ...f, tamanho: (f.valor / total) * VOLTA, inicio: coloridas.slice(0, i).reduce((s, x) => s + (x.valor / total) * VOLTA, 0),
  }))
  const sel = coloridas.find(f => f.nome === foco)

  return <>
    <div className="rosca">
      <svg viewBox="0 0 180 180" role="img" aria-label={`${descricao}: ${itens.map(i => `${i.nome} ${parte((i.valor / total) * 100)}`).join(', ')}`}>
        <g transform="rotate(-90 90 90)">
          {arcos.map(a => <circle key={a.nome} cx="90" cy="90" r={R} fill="none" stroke={a.cor} strokeWidth={a.nome === foco ? 22 : 16}
            opacity={foco && a.nome !== foco ? 0.35 : 1} strokeDasharray={`${Math.max(a.tamanho - 2.5, 1)} ${VOLTA}`} strokeDashoffset={-a.inicio}
            onPointerEnter={() => setFoco(a.nome)} onPointerLeave={() => setFoco(null)} />)}
        </g>
      </svg>
      <p>{sel ? <><b>{parte((sel.valor / total) * 100)}</b>{sel.nome}</> : centro(itens.length)}</p>
    </div>
    <ul className="legenda-rosca">
      {itens.map(i => (
        <li key={i.nome} onPointerEnter={() => setFoco(i.nome)} onPointerLeave={() => setFoco(null)}>
          <i style={{ background: coloridas.find(f => f.nome === i.nome)!.cor }} />
          <span>{i.nome}</span><span className="suave num">{reais(i.valor)}</span><b className="num">{parte((i.valor / total) * 100)}</b>
        </li>
      ))}
    </ul>
  </>
}

function agrupar(fatias: Fatia[]) {
  if (fatias.length <= MAXIMO) return fatias
  // Pode já haver uma fatia chamada "Outros", como a categoria de gastos. Ela entra na soma.
  const maiores = fatias.filter(f => f.nome !== 'Outros').slice(0, MAXIMO - 1)
  return [...maiores, { nome: 'Outros', valor: fatias.filter(f => !maiores.includes(f)).reduce((s, f) => s + f.valor, 0) }]
}
