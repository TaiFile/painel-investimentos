import { useState } from 'react'
import { useEvolucao } from '../../application/useMercado.ts'
import type { Evolucao, PeriodoEvolucao } from '../../domain/modelos.ts'
import { dataCheia, reaisInteiros, useDinheiro } from '../formatters/formato.ts'
import { Abas } from './Abas.tsx'
import { Ajuda } from './Ajuda.tsx'
import { GraficoLinha, type Serie } from './GraficoLinha.tsx'

const PERIODOS: { nome: string; valor: PeriodoEvolucao }[] = [{ nome: '1 mês', valor: '1m' }, { nome: '6 meses', valor: '6m' }, { nome: '1 ano', valor: '1a' }, { nome: 'Desde o início', valor: 'tudo' }]
const INDICES = [
  { nome: 'Não comparar', valor: '' }, { nome: 'Selic', valor: 'selic' }, { nome: 'CDI', valor: 'cdi' }, { nome: 'IPCA', valor: 'ipca' }, { nome: 'Ibovespa', valor: 'ibovespa' }, { nome: 'IFIX', valor: 'ifix' },
  { nome: 'S&P 500', valor: 'sp500' }, { nome: 'Dólar', valor: 'dolar' }, { nome: 'Euro', valor: 'euro' }, { nome: 'Bitcoin', valor: 'bitcoin' }, { nome: 'Ouro', valor: 'ouro' }]

/** A carteira toda ou, com `ticker`, um ativo só. */
export function CartaoEvolucao({ ticker = '', titulo = 'Evolução', versao }: { ticker?: string; titulo?: string; versao: number }) {
  const [periodo, setPeriodo] = useState<PeriodoEvolucao>('tudo')
  const [comparar, setComparar] = useState('')
  const { dados, erro, carregando } = useEvolucao(periodo, ticker, comparar, versao)
  const indice = INDICES.find(i => i.valor === comparar)!.nome
  return (
    <section className="cartao" aria-busy={carregando}>
      <div className="controles">
        <div className="com-ajuda">
          <h2>{ticker ? `Seu dinheiro em ${ticker}` : titulo}</h2>
          <Ajuda sobre="este gráfico">A linha cheia é quanto {ticker ? 'o que você tinha' : 'a carteira'} valia em cada dia, pelo preço de mercado. A tracejada é quanto você pagou por isso. Rendimentos que caíram na conta não entram.</Ajuda>
        </div>
        <Abas rotulo="Período da evolução" valor={periodo} aoMudar={setPeriodo} opcoes={PERIODOS} />
      </div>
      <div className="comparar-com"><span className="suave">Comparar com</span><Abas rotulo="Comparar com" valor={comparar} aoMudar={setComparar} opcoes={INDICES} /></div>
      {erro ? <p className="aviso" role="alert">{erro}</p>
        : !dados ? <p className="suave" role="status">Buscando os preços…</p>
        : <Grafico e={dados} indice={indice} />}
      {/* Só depois de responder: durante a troca, os dados ainda são os do pedido anterior. */}
      {comparar && dados && !carregando && !dados.comparado && <p className="suave">Sem dados do {indice} desde a sua primeira compra.</p>}
    </section>
  )
}

function Grafico({ e, indice }: { e: Evolucao; indice: string }) {
  const { reais, comSinal, escondido } = useDinheiro()
  if (e.datas.length < 2) return <p className="suave">O gráfico aparece a partir do dia seguinte à primeira compra.</p>
  if (e.valor.every(v => v === 0) && e.semPreco.length > 0) return <p className="suave">Não consegui buscar os preços agora. Tente de novo em alguns minutos.</p>
  const series: Serie[] = [{ nome: 'Quanto vale', valores: e.valor, tom: 'principal' }, { nome: 'Quanto você colocou', valores: e.colocado, tom: 'apoio' }]
  if (e.comparado) series.push({ nome: `Se fosse no ${indice}`, valores: e.comparado, tom: 'indice' })
  return (
    <>
      <GraficoLinha datas={e.datas} series={series} altura={300} descricao="Quanto vale, quanto você colocou e a comparação escolhida." eixo={n => (escondido ? '••••' : reaisInteiros(n))}
        ler={i => <>Em {dataCheia(e.datas[i])}: vale <b>{reais(e.valor[i])}</b>, com {reais(e.colocado[i])} colocados ({comSinal(e.valor[i] - e.colocado[i])}).{e.comparado && <> No {indice}, seriam <b>{reais(e.comparado[i])}</b>.</>}</>} />
      {e.semPreco.length > 0 && <p className="suave">Sem preço na internet agora, fora do gráfico: {e.semPreco.join(', ')}.</p>}
    </>
  )
}
