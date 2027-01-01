import { useState } from 'react'
import type { Aplicacao, Posicao } from '../../domain/modelos.ts'
import { hojeEmSaoPaulo } from '../../domain/regras.ts'
import { dataCurta, mesAno, pct, preco, qtd, taxaDe, useDinheiro } from '../formatters/formato.ts'
import { Monograma } from './Monograma.tsx'
import { Variacao } from './Variacao.tsx'

type Coluna = 'ticker' | 'diaPct' | 'valor' | 'resultadoPct'
const COLUNAS: { id: Coluna; nome: string }[] = [
  { id: 'ticker', nome: 'Ativo' }, { id: 'diaPct', nome: 'Preço e dia' }, { id: 'valor', nome: 'Você tem' }, { id: 'resultadoPct', nome: 'Resultado' },
]

type Linha = { ordem: Record<Coluna, string | number | null> } & ({ p: Posicao; a?: undefined } | { a: Aplicacao; p?: undefined })
const TIPO = { titulo: 'Título', conta: 'Conta', cofrinho: 'Cofrinho' }

/** `aplicacoes`: a renda fixa, na mesma tabela. */
export function TabelaPosicoes({ posicoes, aplicacoes = [] }: { posicoes: Posicao[]; aplicacoes?: Aplicacao[] }) {
  const [ordem, setOrdem] = useState<{ id: Coluna; desc: boolean }>({ id: 'valor', desc: true })
  const { reais, comSinal } = useDinheiro()
  const todas: Linha[] = [...posicoes.map(p => ({ p, ordem: p })), ...aplicacoes.map(a => ({ a, ordem: { ticker: a.nome, diaPct: null, valor: a.valor, resultadoPct: null } }))]
  const chave = (l: Linha) => l.ordem[ordem.id] ?? -Infinity
  const linhas = todas.sort((a, b) => {
    const [x, y] = [chave(a), chave(b)]
    return (x < y ? -1 : x > y ? 1 : 0) * (ordem.desc ? -1 : 1)
  })
  const ordenar = (id: Coluna) => setOrdem(o => ({ id, desc: o.id === id ? !o.desc : id !== 'ticker' }))

  return (
    <table className="tabela">
      <thead>
        <tr>{COLUNAS.map(c => (
          <th key={c.id} scope="col" aria-sort={ordem.id !== c.id ? undefined : ordem.desc ? 'descending' : 'ascending'}>
            <button onClick={() => ordenar(c.id)}>{c.nome}<span aria-hidden="true">{ordem.id === c.id ? (ordem.desc ? ' ↓' : ' ↑') : ''}</span></button>
          </th>
        ))}</tr>
      </thead>
      <tbody>
        {linhas.map(({ p, a }) => a ? <LinhaRendaFixa key={a.id} a={a} /> : (
          <tr key={p.ticker}>
            <th scope="row"><a className="ativo" href={`#/ativos/${p.ticker}`}><Monograma ticker={p.ticker} /><span><b>{p.ticker}</b><small>{p.classe}</small></span></a></th>
            <td>
              {p.preco === null ? 'Sem preço' : preco(p.preco)}
              <small>{p.precoAntigo ? `Preço de ${dataCurta(p.dataPreco!)}` : p.diaPct !== null ? <Variacao n={p.diaPct}>{pct(p.diaPct)}</Variacao> : null}</small>
            </td>
            <td>{p.valor === null ? '–' : reais(p.valor)}<small>{qtd(p.quantidade)} × {preco(p.precoMedio)}</small></td>
            <td>{p.resultado === null ? '–' : <><Variacao n={p.resultado}>{pct(p.resultadoPct!, 1)}</Variacao><small>{comSinal(p.resultado)}</small></>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function LinhaRendaFixa({ a }: { a: Aplicacao }) {
  const { reais, comSinal } = useDinheiro()
  return (
    <tr>
      <th scope="row"><a className="ativo" href="#/renda-fixa"><Monograma ticker={a.nome} /><span><b>{a.nome}</b><small>{TIPO[a.tipo]}, {a.instituicao}</small></span></a></th>
      <td><small>{taxaDe(a, hojeEmSaoPaulo())}</small></td>
      <td>{reais(a.valor)}</td>
      <td><Variacao n={a.ganhoTotal}>{comSinal(a.ganhoTotal)}</Variacao><small>desde {mesAno(a.desde)}</small></td>
    </tr>
  )
}
