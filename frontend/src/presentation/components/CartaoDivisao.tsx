import { useState } from 'react'
import type { Posicao } from '../../domain/modelos.ts'
import { dividirPorClasse } from '../../domain/regras.ts'
import { NOME_CLASSE, parte, useDinheiro } from '../formatters/formato.ts'
import { Abas } from './Abas.tsx'
import { Cartao } from './Cartao.tsx'

const R = 70, VOLTA = 2 * Math.PI * R, MAXIMO = 8

export function CartaoDivisao({ posicoes, total }: { posicoes: Posicao[]; total: number }) {
  const [por, setPor] = useState<'ativo' | 'tipo'>('ativo')
  const [foco, setFoco] = useState<string | null>(null)
  const { reais } = useDinheiro()
  if (total === 0) return null

  let itens = por === 'tipo'
    ? dividirPorClasse(posicoes).map(c => ({ nome: NOME_CLASSE[c.classe] as string, valor: c.valor }))
    : posicoes.filter(p => p.valor).map(p => ({ nome: p.ticker, valor: p.valor! }))
  if (itens.length > MAXIMO) {
    itens = [...itens.slice(0, MAXIMO - 1), { nome: 'Outros', valor: itens.slice(MAXIMO - 1).reduce((s, i) => s + i.valor, 0) }]
  }
  // Ordem alfabética na rosca: a cor de cada ativo não muda quando os pesos mudam.
  const fatias = [...itens].sort((a, b) => a.nome.localeCompare(b.nome)).map((f, i) => ({ ...f, cor: `var(--serie-${i + 1})` }))
  const arcos = fatias.map((f, i) => ({
    ...f, tamanho: (f.valor / total) * VOLTA, inicio: fatias.slice(0, i).reduce((s, x) => s + (x.valor / total) * VOLTA, 0),
  }))
  const sel = fatias.find(f => f.nome === foco)

  return (
    <Cartao titulo="Divisão" acao={
      <Abas rotulo="Dividir por" valor={por} aoMudar={v => { setPor(v); setFoco(null) }} opcoes={[{ nome: 'Ativo', valor: 'ativo' }, { nome: 'Tipo', valor: 'tipo' }]} />}>
      <div className="rosca">
        <svg viewBox="0 0 180 180" role="img" aria-label={`Divisão da carteira: ${itens.map(i => `${i.nome} ${parte((i.valor / total) * 100)}`).join(', ')}`}>
          <g transform="rotate(-90 90 90)">
            {arcos.map(a => <circle key={a.nome} cx="90" cy="90" r={R} fill="none" stroke={a.cor} strokeWidth={a.nome === foco ? 22 : 16}
              opacity={foco && a.nome !== foco ? 0.35 : 1} strokeDasharray={`${Math.max(a.tamanho - 2.5, 1)} ${VOLTA}`} strokeDashoffset={-a.inicio}
              onPointerEnter={() => setFoco(a.nome)} onPointerLeave={() => setFoco(null)} />)}
          </g>
        </svg>
        <p><b>{sel ? parte((sel.valor / total) * 100) : itens.length}</b>{sel ? sel.nome : por === 'tipo' ? 'tipos' : 'ativos'}</p>
      </div>
      <ul className="legenda-rosca">
        {itens.map(i => (
          <li key={i.nome} onPointerEnter={() => setFoco(i.nome)} onPointerLeave={() => setFoco(null)}>
            <i style={{ background: fatias.find(f => f.nome === i.nome)!.cor }} />
            <span>{i.nome}</span><span className="suave num">{reais(i.valor)}</span><b className="num">{parte((i.valor / total) * 100)}</b>
          </li>
        ))}
      </ul>
    </Cartao>
  )
}
