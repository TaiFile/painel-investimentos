import { type ReactNode, useEffect, useRef, useState } from 'react'
import { afastar, escalaComum, escalaDeRendimento } from '../../domain/escala.ts'
import { dataCheia, mesAno, pct, pctEixo } from '../formatters/formato.ts'

export interface LinhaDoGrafico { id: string; nome: string; cor: string; valores: (number | null)[] }
const M = { cima: 14, baixo: 26 }
interface Props {
  datas: string[]
  linhas: LinhaDoGrafico[]
  altura?: number
  /** Sem estes, os valores são rendimento em %. */
  reais?: { leitura: (n: number) => string; eixo: (n: number) => string }
  /** Frase do ponto escolhido, acima do gráfico. */
  titulo?: (i: number) => ReactNode
  descricao?: string
}

const curto = (nome: string, cabe: number) => (nome.length > cabe ? `${nome.slice(0, cabe - 1).trimEnd()}…` : nome)

export function GraficoComparacao({ datas, linhas, altura = 340, reais, titulo = i => <>De {dataCheia(datas[0])} a {dataCheia(datas[i])}</>,
  descricao = 'Rendimento acumulado de cada índice no período.' }: Props) {
  const [foco, setFoco] = useState<number | null>(null)
  const [largura, setLargura] = useState(600)
  const caixa = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setLargura(e.contentRect.width))
    o.observe(caixa.current!)
    return () => o.disconnect()
  }, [])

  const fim = datas.length - 1
  const sel = Math.min(foco ?? fim, fim)
  const valores = linhas.flatMap(l => l.valores.filter(v => v !== null))
  const escala = reais ? escalaComum(valores) : escalaDeRendimento(valores)
  const { leitura, eixo } = reais ?? { leitura: (n: number) => pct(n, 1), eixo: pctEixo }
  const nomes = linhas.map(l => curto(l.nome, largura < 480 ? 11 : 20))
  const esq = 10 + Math.max(42, 6.6 * Math.max(...escala.marcas.map(n => eixo(n).length)))
  const dir = 26 + 6.8 * Math.max(...nomes.map(n => n.length))
  const chao = altura - M.baixo
  const x = (i: number) => esq + (i / fim) * (largura - esq - dir)
  const y = (n: number) => M.cima + (1 - escala.posicao(n)) * (chao - M.cima)
  const tracado = (v: (number | null)[]) => v.map((n, i) => (n === null ? '' : `${i && v[i - 1] !== null ? 'L' : 'M'}${x(i).toFixed(1)},${y(n).toFixed(1)}`)).join('')
  /** O IPCA termina antes dos outros: vale o último número até a data escolhida. */
  const ate = (v: (number | null)[], i: number) => { while (i > 0 && v[i] === null) i--; return v[i] ?? 0 }
  const rotulos = afastar(linhas.map(l => y(ate(l.valores, fim))), 16, chao)

  return (
    <div className="comparacao">
      <div aria-live="polite">
        <p>{titulo(sel)}</p>
        <ul className="leitura-series">
          {linhas.map(l => <li key={l.id}><i style={{ background: l.cor }} />{l.nome} <b>{leitura(ate(l.valores, sel))}</b></li>)}
        </ul>
      </div>
      <div ref={caixa}>
        <svg className="grafico" width={largura} height={altura} role="img" tabIndex={0} aria-label={`${descricao} Use as setas para percorrer as datas.`}
          onPointerMove={e => {
            const px = e.clientX - e.currentTarget.getBoundingClientRect().left
            setFoco(Math.max(0, Math.min(fim, Math.round(((px - esq) / (largura - esq - dir)) * fim))))
          }}
          onPointerLeave={() => setFoco(null)}
          onKeyDown={e => {
            const passo = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
            if (passo) { e.preventDefault(); setFoco(Math.max(0, Math.min(fim, sel + passo))) }
          }}>
          {escala.marcas.map(n => <g key={n}>
            <line className={Math.abs(n) < 1e-9 ? 'grade zero' : 'grade'} x1={esq} x2={largura - dir} y1={y(n)} y2={y(n)} />
            <text x={esq - 6} y={y(n) + 4} textAnchor="end">{eixo(n)}</text>
          </g>)}
          {linhas.map(l => <path key={l.id} className="linha" stroke={l.cor} d={tracado(l.valores)} />)}
          <line className="guia" x1={x(sel)} x2={x(sel)} y1={M.cima} y2={chao} />
          {linhas.map((l, k) => <g key={l.id}>
            {l.valores[sel] !== null && <circle className="ponto" fill={l.cor} cx={x(sel)} cy={y(l.valores[sel])} r="4.5" />}
            <text className="nome-linha" x={largura - dir + 10} y={rotulos[k] + 4}><tspan fill={l.cor}>● </tspan>{nomes[k]}</text>
          </g>)}
          <text x={esq} y={altura - 6}>{mesAno(datas[0])}</text>
          <text x={largura - dir} y={altura - 6} textAnchor="end">{mesAno(datas[fim])}</text>
        </svg>
      </div>
      {escala.proporcional && <p className="suave">Como um deles rendeu muito mais, a escala é proporcional: subir o mesmo tanto no gráfico é crescer a mesma porcentagem.</p>}
    </div>
  )
}
