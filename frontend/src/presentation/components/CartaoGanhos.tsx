import { useState } from 'react'
import type { useGanhos } from '../../application/useMercado.ts'
import type { Ganho, Ganhos, RendaFixa } from '../../domain/modelos.ts'
import { hojeEmSaoPaulo, somarGanhos } from '../../domain/regras.ts'
import { dataCheia, dataCurta, pct, useDinheiro } from '../formatters/formato.ts'
import { Abas } from './Abas.tsx'
import { Ajuda } from './Ajuda.tsx'
import { ColunasDeGanho, type Passo } from './ColunasDeGanho.tsx'
import { Variacao } from './Variacao.tsx'

type Fonte = 'tudo' | 'bolsa' | 'renda-fixa'
interface Props { consulta: ReturnType<typeof useGanhos>; ticker?: string; /** Com ela, o cartão soma a renda fixa e deixa ver cada parte. */ rendaFixa?: RendaFixa }

/** Quanto a pessoa colocou e quanto ganhou em reais, por dia e por mês. */
export function CartaoGanhos({ consulta: { dados, erro, carregando }, ticker = '', rendaFixa }: Props) {
  const [escolhida, setFonte] = useState<Fonte>('tudo')
  const fonte = rendaFixa ? escolhida : 'bolsa'
  const [passo, setPasso] = useState<Passo>('dia')
  const g = dados?.ganhos
  return (
    <section className="cartao" aria-busy={carregando}>
      <div className="controles">
        <div className="com-ajuda">
          <h2>{ticker ? `Quanto você ganhou com ${ticker}` : 'Quanto você ganhou'}</h2>
          <Ajuda sobre="os ganhos">É quanto o valor mudou, mais os rendimentos que caíram na conta. Comprar ou vender não conta como ganho nem perda. O % é sobre o que você tinha antes mais o que comprou no período.{rendaFixa && ' O preço do Tesouro sai no dia útil seguinte, então o último dia pode ainda não ter ele.'}</Ajuda>
        </div>
        {rendaFixa && <Abas<Fonte> rotulo="Ganhos de" valor={fonte} aoMudar={setFonte} opcoes={[{ nome: 'Tudo', valor: 'tudo' }, { nome: 'Bolsa', valor: 'bolsa' }, { nome: 'Renda fixa', valor: 'renda-fixa' }]} />}
        {(g || fonte !== 'bolsa') && <Abas<Passo> rotulo="Ganhos por" valor={passo} aoMudar={setPasso} opcoes={[{ nome: 'Por dia', valor: 'dia' }, { nome: 'Por mês', valor: 'mes' }]} />}
      </div>
      {fonte === 'renda-fixa' ? <Soma rendaFixa={rendaFixa!} passo={passo} />
        : erro ? <p className="aviso" role="alert">{erro}</p>
        : !dados ? <p className="suave" role="status">Buscando os preços…</p>
        : fonte === 'tudo' ? <Soma g={g} rendaFixa={rendaFixa!} passo={passo} />
        : !g ? <p className="suave">{dados.semPreco.length ? 'Não consegui buscar os preços agora. Tente de novo em alguns minutos.' : 'Os ganhos aparecem depois do primeiro pregão com o ativo na carteira.'}</p>
        : <><Resumo g={g} /><ColunasDeGanho key={passo} passo={passo} dias="pregões"
            itens={passo === 'dia' ? g.dias.map(d => ({ quando: d.data, ...d.ganho })) : g.meses.map(m => ({ quando: m.mes, ...m.ganho }))} /></>}
      {fonte !== 'renda-fixa' && (g || fonte === 'tudo') && dados && dados.semPreco.length > 0 && <p className="suave">Sem preço na internet agora, fora da conta: {dados.semPreco.join(', ')}.</p>}
    </section>
  )
}

/** Sem %: o banco não informa quanto a pessoa colocou em cada título. */
function Soma({ g, rendaFixa: r, passo }: { g?: Ganhos | null; rendaFixa: RendaFixa; passo: Passo }) {
  const { reais, comSinal } = useDinheiro()
  const hoje = hojeEmSaoPaulo()
  const bolsa = g ? [{ vale: g.vale, dias: g.dias.map(d => ({ data: d.data, valor: d.ganho.valor })), meses: g.meses.map(m => ({ mes: m.mes, valor: m.ganho.valor })) }] : []
  const s = somarGanhos([...bolsa, { vale: r.total, dias: r.dias, meses: r.meses }], hoje)
  if (!s) return <p className="suave">Os ganhos aparecem a partir do primeiro dia de rendimento.</p>
  const item = (nome: string, valor: number) => <div><dt>{nome}</dt><dd><Variacao n={valor}>{comSinal(valor)}</Variacao></dd></div>
  return <>
    <dl className="resumo-ganhos">
      <div><dt>Você tem</dt><dd>{reais(s.vale)}{g && <small>{reais(g.vale)} na bolsa</small>}</dd></div>
      {item(s.dia.quando === hoje ? 'Hoje' : `No dia ${dataCurta(s.dia.quando)}`, s.dia.valor)}
      {item('Neste mês', s.mes)}
      {item('Neste ano', s.ano)}
    </dl>
    <ColunasDeGanho key={passo} passo={passo} dias="dias" itens={passo === 'dia' ? s.dias : s.meses} />
  </>
}

function Resumo({ g }: { g: Ganhos }) {
  const { reais, comSinal } = useDinheiro()
  const item = (nome: string, x: Ganho) => <div><dt>{nome}</dt><dd><Variacao n={x.valor}>{comSinal(x.valor)}</Variacao><small>{pct(x.pct)}</small></dd></div>
  return (
    <dl className="resumo-ganhos">
      <div><dt>Você colocou</dt><dd>{reais(g.colocado)}<small>vale {reais(g.vale)}</small></dd></div>
      {item(g.dia === hojeEmSaoPaulo() ? 'Hoje' : `No dia ${dataCurta(g.dia)}`, g.resumo.dia)}
      {item('Neste mês', g.resumo.mes)}
      {item('Neste ano', g.resumo.ano)}
      {item(`Desde ${dataCheia(g.desde)}`, g.resumo.total)}
    </dl>
  )
}
