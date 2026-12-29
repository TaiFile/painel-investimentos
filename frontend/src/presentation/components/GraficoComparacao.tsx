import { useEffect, useRef, useState } from 'react'
import { afastar, escalaDeRendimento } from '../../domain/escala.ts'
import { dataCheia, mesAno, pct, pctEixo } from '../formatters/formato.ts'

export interface LinhaDoGrafico { id: string; nome: string; cor: string; valores: (number | null)[] }
const M = { cima: 14, baixo: 26, esq: 52, dir: 92 }

export function GraficoComparacao({ datas, linhas, altura = 340 }: { datas: string[]; linhas: LinhaDoGrafico[]; altura?: number }) {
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
  const escala = escalaDeRendimento(linhas.flatMap(l => l.valores.filter(v => v !== null)))
  const chao = altura - M.baixo
  const x = (i: number) => M.esq + (i / fim) * (largura - M.esq - M.dir)
  const y = (n: number) => M.cima + (1 - escala.posicao(n)) * (chao - M.cima)
  const tracado = (v: (number | null)[]) => v.map((n, i) => (n === null ? '' : `${i && v[i - 1] !== null ? 'L' : 'M'}${x(i).toFixed(1)},${y(n).toFixed(1)}`)).join('')
  /** O IPCA termina antes dos outros: vale o último número até a data escolhida. */
  const ate = (v: (number | null)[], i: number) => { while (i > 0 && v[i] === null) i--; return v[i] ?? 0 }
  const rotulos = afastar(linhas.map(l => y(ate(l.valores, fim))), 16, chao)

  return (
    <div className="comparacao">
      <div aria-live="polite">
        <p>De {dataCheia(datas[0])} a {dataCheia(datas[sel])}</p>
        <ul className="leitura-series">
          {linhas.map(l => <li key={l.id}><i style={{ background: l.cor }} />{l.nome} <b>{pct(ate(l.valores, sel), 1)}</b></li>)}
        </ul>
      </div>
      <div ref={caixa}>
        <svg className="grafico" width={largura} height={altura} role="img" tabIndex={0} aria-label="Rendimento acumulado de cada índice no período. Use as setas para percorrer as datas."
          onPointerMove={e => {
            const px = e.clientX - e.currentTarget.getBoundingClientRect().left
            setFoco(Math.max(0, Math.min(fim, Math.round(((px - M.esq) / (largura - M.esq - M.dir)) * fim))))
          }}
          onPointerLeave={() => setFoco(null)}
          onKeyDown={e => {
            const passo = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
            if (passo) { e.preventDefault(); setFoco(Math.max(0, Math.min(fim, sel + passo))) }
          }}>
          {escala.marcas.map(n => <g key={n}>
            <line className={Math.abs(n) < 1e-9 ? 'grade zero' : 'grade'} x1={M.esq} x2={largura - M.dir} y1={y(n)} y2={y(n)} />
            <text x={M.esq - 6} y={y(n) + 4} textAnchor="end">{pctEixo(n)}</text>
          </g>)}
          {linhas.map(l => <path key={l.id} className="linha" stroke={l.cor} d={tracado(l.valores)} />)}
          <line className="guia" x1={x(sel)} x2={x(sel)} y1={M.cima} y2={chao} />
          {linhas.map((l, k) => <g key={l.id}>
            {l.valores[sel] !== null && <circle className="ponto" fill={l.cor} cx={x(sel)} cy={y(l.valores[sel])} r="4.5" />}
            <text className="nome-linha" x={largura - M.dir + 10} y={rotulos[k] + 4}><tspan fill={l.cor}>● </tspan>{l.nome}</text>
          </g>)}
          <text x={M.esq} y={altura - 6}>{mesAno(datas[0])}</text>
          <text x={largura - M.dir} y={altura - 6} textAnchor="end">{mesAno(datas[fim])}</text>
        </svg>
      </div>
      {escala.proporcional && <p className="suave">Como um deles rendeu muito mais, a escala é proporcional: subir o mesmo tanto no gráfico é crescer a mesma porcentagem.</p>}
    </div>
  )
}
