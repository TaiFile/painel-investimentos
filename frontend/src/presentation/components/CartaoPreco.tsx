import { useState } from 'react'
import { usePrecos } from '../../application/useMercado.ts'
import type { Operacao, PeriodoEvolucao, PrecosDoAtivo } from '../../domain/modelos.ts'
import { dataCheia, mesLongo, pct, preco, qtd } from '../formatters/formato.ts'
import { Abas } from './Abas.tsx'
import { BarrasDivergentes } from './BarrasDivergentes.tsx'
import { Cartao } from './Cartao.tsx'
import { GraficoLinha } from './GraficoLinha.tsx'

const PERIODOS: { nome: string; valor: PeriodoEvolucao }[] = [{ nome: '1 mês', valor: '1m' }, { nome: '6 meses', valor: '6m' }, { nome: '1 ano', valor: '1a' }, { nome: '5 anos', valor: '5a' }]

/** Preço de mercado com as compras e vendas marcadas, a faixa do ano e o rendimento de cada mês. */
export function CartoesDePreco({ ticker, operacoes, precoMedio }: { ticker: string; operacoes: Operacao[]; precoMedio?: number }) {
  const [periodo, setPeriodo] = useState<PeriodoEvolucao>('1a')
  const { dados, erro, carregando } = usePrecos(ticker, periodo)
  const p = dados?.precos
  return (
    <>
      <section className="cartao" aria-busy={carregando}>
        <div className="controles"><h2>Preço de {ticker}</h2><Abas rotulo="Período do preço" valor={periodo} aoMudar={setPeriodo} opcoes={PERIODOS} /></div>
        {erro ? <p className="aviso" role="alert">{erro}</p>
          : !dados ? <p className="suave" role="status">Buscando os preços…</p>
          : !p || p.datas.length < 2 ? <p className="suave">Não consegui buscar o preço deste ativo agora.</p>
          : <><Preco p={p} operacoes={operacoes} precoMedio={precoMedio} /><Faixa p={p} /></>}
      </section>
      {p && p.meses.length > 0 && (
        <Cartao titulo={`Quanto ${ticker} rendeu em cada mês`}>
          <BarrasDivergentes itens={[...p.meses].reverse().map(m => ({ nome: mesLongo(m.mes), pct: m.pct }))} />
          <p className="fontes">É o rendimento do ativo no mercado, mesmo antes da sua compra, já com os rendimentos pagos. O mês atual vai até o último preço.</p>
        </Cartao>
      )}
    </>
  )
}

function Preco({ p, operacoes, precoMedio }: { p: PrecosDoAtivo; operacoes: Operacao[]; precoMedio?: number }) {
  const marcos = operacoes.filter(o => o.data >= p.datas[0]).map(o => {
    // Os pontos do gráfico não são diários: usa o primeiro a partir da operação.
    const i = p.datas.findIndex(d => d >= o.data)
    return { i: i < 0 ? p.datas.length - 1 : i, tom: o.tipo, titulo: `${o.tipo === 'compra' ? 'Compra' : 'Venda'} de ${qtd(o.quantidade)} em ${dataCheia(o.data)}` }
  })
  return (
    <>
      <GraficoLinha datas={p.datas} altura={280} descricao="Preço no período, com suas compras e vendas." eixo={preco} marcos={marcos}
        series={[{ nome: 'Preço', valores: p.precos, tom: 'principal' }, ...(precoMedio === undefined ? [] : [{ nome: 'Seu preço médio', valores: p.datas.map(() => precoMedio), tom: 'apoio' as const }])]}
        ler={i => <>Em {dataCheia(p.datas[i])}: <b>{preco(p.precos[i])}</b>, {pct((p.precos[i] / (precoMedio ?? p.precos[0]) - 1) * 100, 1)} {precoMedio === undefined ? 'desde o começo do gráfico' : 'sobre o seu preço médio'}</>} />
      {marcos.length > 0 && <ul className="legenda marcos">{marcos.some(m => m.tom === 'compra') && <li className="compra">Suas compras</li>}{marcos.some(m => m.tom === 'venda') && <li className="venda">Suas vendas</li>}</ul>}
    </>
  )
}

function Faixa({ p }: { p: PrecosDoAtivo }) {
  const atual = p.precos.at(-1)!
  const onde = p.maxima12m === p.minima12m ? 50 : Math.min(100, Math.max(0, ((atual - p.minima12m) / (p.maxima12m - p.minima12m)) * 100))
  return (
    <div className="faixa">
      <span><small>Menor em 12 meses</small>{preco(p.minima12m)}</span>
      <div role="img" aria-label={`O preço atual, ${preco(atual)}, está a ${Math.round(onde)}% do caminho entre o menor e o maior preço em 12 meses.`}><i style={{ left: `${onde}%` }} /></div>
      <span className="num"><small>Maior em 12 meses</small>{preco(p.maxima12m)}</span>
    </div>
  )
}
