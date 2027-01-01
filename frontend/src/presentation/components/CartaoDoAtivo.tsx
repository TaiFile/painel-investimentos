import type { ReactNode } from 'react'
import type { AtivoDetalhado, GanhoDetalhado } from '../../domain/regras.ts'
import { hojeEmSaoPaulo } from '../../domain/regras.ts'
import { dataCheia, dataCurta, decimal, mesAno, parte, pct, preco, qtd, useDinheiro } from '../formatters/formato.ts'
import { MiniColunas } from './MiniColunas.tsx'
import { Monograma } from './Monograma.tsx'
import { Variacao } from './Variacao.tsx'

/** Tudo sobre um ativo em um cartão só: quanto tem, quanto rendeu e quanto pagou. `total`: o de todos os ativos. */
export function CartaoDoAtivo({ a, total }: { a: AtivoDetalhado; total: number }) {
  const { reais } = useDinheiro()
  return (
    <li className="cartao cartao-ativo">
      <header>
        <a className="ativo" href={a.link}><Monograma ticker={a.nome} /><span><b>{a.nome}</b><small>{a.detalhe}</small></span></a>
        <p className="num"><b>{a.valor === null ? 'Sem preço' : reais(a.valor)}</b>{a.valor !== null && total > 0 && <small>{parte((a.valor / total) * 100)} do total</small>}</p>
      </header>
      <dl className="ganhos-do-ativo">
        <Ganho nome={a.data === null ? 'No dia' : a.data === hojeEmSaoPaulo() ? 'Hoje' : `Em ${dataCurta(a.data)}`} g={a.ganhos.dia} />
        <Ganho nome="No mês" g={a.ganhos.mes} />
        <Ganho nome="No ano" g={a.ganhos.ano} />
        <Ganho nome={a.aplicacao ? `Desde ${mesAno(a.aplicacao.desde)}` : 'Resultado total'} g={a.ganhos.total} />
      </dl>
      {a.dias.length > 0 && <MiniColunas dias={a.dias} />}
      <Fatos a={a} />
    </li>
  )
}

function Ganho({ nome, g }: { nome: string; g: GanhoDetalhado | null }) {
  const { comSinal } = useDinheiro()
  return <div><dt>{nome}</dt><dd>{g ? <><Variacao n={g.valor}>{comSinal(g.valor)}</Variacao>{g.pct !== null && <small>{pct(g.pct)}</small>}</> : '–'}</dd></div>
}

function Fatos({ a: { posicao: p, aplicacao: r, desde, recebido } }: { a: AtivoDetalhado }) {
  const { reais } = useDinheiro()
  const linhas: [string, ReactNode][] = p ? [
    ['Quantidade', qtd(p.quantidade)],
    ['Preço médio', preco(p.precoMedio)],
    ['Preço atual', p.preco === null ? '–' : <>{preco(p.preco)}{p.precoAntigo && <small> de {dataCurta(p.dataPreco!)}</small>}</>],
    ['Você colocou', reais(p.custo)],
    ...(recebido ? [['Rendimentos recebidos', reais(recebido)] as [string, ReactNode]] : []),
    ...(desde ? [['Primeira compra', dataCheia(desde)] as [string, ReactNode]] : []),
  ] : [
    ['Tipo', { titulo: 'Título', conta: 'Conta que rende', cofrinho: 'Cofrinho' }[r!.tipo]],
    ...(r!.percentualCdi !== null ? [['Rende', `${decimal(r!.percentualCdi)}% do CDI`] as [string, ReactNode]] : r!.taxa ? [['Taxa', r!.taxa] as [string, ReactNode]] : []),
    ...(r!.vencimento ? [['Vencimento', dataCheia(r!.vencimento)] as [string, ReactNode]] : []),
  ]
  return <dl className="parcelas">{linhas.map(([nome, valor]) => <div key={nome}><dt>{nome}</dt><dd>{valor}</dd></div>)}</dl>
}
