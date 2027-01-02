import { type ReactNode, useState } from 'react'
import { dataCurta, mesAno } from '../formatters/formato.ts'
import { useLargura } from './useLargura.ts'

/** `valores` pode acabar antes das datas, como num mês em andamento. */
export interface Serie { nome: string; valores: number[]; tom: 'principal' | 'apoio' | 'indice' }
interface Props {
  datas: string[]
  series: Serie[]
  altura?: number
  eixo: (n: number) => string
  /** Frase do dia escolhido, mostrada acima do gráfico. */
  ler: (i: number) => ReactNode
  descricao: string
  /** Nome de cada ponto no eixo de baixo. Sem ele, usa o dia. */
  rotulo?: (i: number) => string
  passo?: string
  /** Bolinhas sobre a linha principal, como as compras. */
  marcos?: { i: number; tom: 'compra' | 'venda'; titulo: string }[]
}
const M = { cima: 10, baixo: 26 }

export function GraficoLinha({ datas, series, altura = 250, eixo, ler, descricao, rotulo = i => (datas[0].slice(0, 4) === datas.at(-1)!.slice(0, 4) ? dataCurta : mesAno)(datas[i]), passo: oQuePercorre = 'os dias', marcos = [] }: Props) {
  const [foco, setFoco] = useState<number | null>(null)
  const { caixa, largura } = useLargura()

  const fim = datas.length - 1
  const sel = Math.min(foco ?? series[0].valores.length - 1, fim)
  const todos = series.flatMap(s => s.valores)
  const [a, b] = [Math.min(...todos), Math.max(...todos)]
  const folga = (b - a) * 0.12 || Math.abs(b) * 0.02 || 1
  const [min, max] = [a - folga, b + folga]
  const [t0, t1] = [Date.parse(datas[0]), Date.parse(datas[fim])]
  const marcas = [...new Set([0, 1, 2, 3].map(i => a + ((b - a) * i) / 3))]
  const dir = Math.max(66, 16 + 6.8 * Math.max(...marcas.map(n => eixo(n).length)))
  const x = (i: number) => 6 + ((Date.parse(datas[i]) - t0) / (t1 - t0)) * (largura - dir - 12)
  const y = (n: number) => M.cima + (1 - (n - min) / (max - min)) * (altura - M.cima - M.baixo)
  const linha = (v: number[]) => v.map((n, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(n).toFixed(1)}`).join('')
  const chao = altura - M.baixo
  const doFundo = [...series].reverse()

  return (
    <>
      <p className="leitura" aria-live="polite">{ler(sel)}</p>
      <div ref={caixa}>
        <svg className="grafico" width={largura} height={altura} role="img" tabIndex={0} aria-label={`${descricao} Use as setas para percorrer ${oQuePercorre}.`}
          onPointerMove={e => {
            const px = e.clientX - e.currentTarget.getBoundingClientRect().left
            setFoco(datas.reduce((m, _, i) => (Math.abs(x(i) - px) < Math.abs(x(m) - px) ? i : m), 0))
          }}
          onPointerLeave={() => setFoco(null)}
          onKeyDown={e => {
            const passo = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
            if (passo) { e.preventDefault(); setFoco(Math.max(0, Math.min(fim, sel + passo))) }
          }}>
          {marcas.map(n => <g key={n}>
            <line className="grade" x1={0} x2={largura - dir} y1={y(n)} y2={y(n)} />
            <text x={largura - dir + 8} y={y(n) + 4}>{eixo(n)}</text>
          </g>)}
          {series.filter(s => s.tom === 'principal').map(s =>
            <path key={s.nome} className="area" d={`${linha(s.valores)}L${x(s.valores.length - 1)},${chao}L${x(0)},${chao}Z`} />)}
          {doFundo.map(s => <path key={s.nome} className={`linha ${s.tom}`} d={linha(s.valores)} />)}
          {marcos.map((m, k) => <circle key={k} className={`marco ${m.tom}`} cx={x(m.i)} cy={y(series[0].valores[m.i])} r="5"><title>{m.titulo}</title></circle>)}
          <line className="guia" x1={x(sel)} x2={x(sel)} y1={M.cima} y2={chao} />
          {doFundo.filter(s => sel < s.valores.length).map(s => <circle key={s.nome} className={`ponto ${s.tom}`} cx={x(sel)} cy={y(s.valores[sel])} r="4.5" />)}
          <text x={6} y={altura - 6}>{rotulo(0)}</text>
          <text x={largura - dir - 6} y={altura - 6} textAnchor="end">{rotulo(fim)}</text>
        </svg>
      </div>
      {series.length > 1 && <ul className="legenda">{series.map(s => <li key={s.nome} className={s.tom}>{s.nome}</li>)}</ul>}
    </>
  )
}
