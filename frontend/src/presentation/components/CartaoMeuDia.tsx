import type { MeuDia, PontoDeAtencao } from '../../domain/modelos.ts'
import { dataCurta, decimal, parte, pct, useDinheiro } from '../formatters/formato.ts'
import { Cartao } from './Cartao.tsx'
import { Monograma } from './Monograma.tsx'
import { Variacao } from './Variacao.tsx'

export function CartaoMeuDia({ dia }: { dia: MeuDia }) {
  const { comSinal } = useDinheiro()
  if (!dia.data || dia.variacao === null) return <Cartao titulo="Resumo da sua carteira"><p className="suave">Não consegui buscar os preços dos seus ativos agora.</p></Cartao>
  const sobe = dia.ativos.find(a => a.variacao > 0)
  const desce = dia.ativos.find(a => a.variacao < 0)
  return (
    <Cartao titulo="Resumo da sua carteira" acao={<span className="suave">{dataCurta(dia.data)}</span>}>
      <p className="destaque"><Variacao n={dia.variacao}>{comSinal(dia.variacao)}{dia.variacaoPct !== null && ` (${pct(dia.variacaoPct)})`}</Variacao></p>
      <p>
        {sobe && <>Quem mais ajudou foi <b>{sobe.ticker}</b>, com {comSinal(sobe.variacao)}. </>}
        {desce && <>Quem mais pesou foi <b>{desce.ticker}</b>, com {comSinal(desce.variacao)}. </>}
        {dia.ibovespaPct !== null && <>O Ibovespa {dia.ibovespaPct === 0 ? 'ficou parado' : `${dia.ibovespaPct > 0 ? 'subiu' : 'caiu'} ${decimal(Math.abs(dia.ibovespaPct))}%`}.</>}
      </p>
      <ul className="ativos-do-dia">
        {dia.ativos.map(a => (
          <li key={a.ticker}><a href={`#/ativos/${a.ticker}`}>{a.ticker}</a><Variacao n={a.variacao}>{pct(a.variacaoPct, 1)}</Variacao></li>
        ))}
      </ul>
      {dia.semPreco.length > 0 && <p className="suave">Sem preço deste dia: {dia.semPreco.join(', ')}.</p>}
    </Cartao>
  )
}

const explicar = ({ tipo, pct: n }: PontoDeAtencao) => ({
  'queda-no-mes': `Caiu ${parte(Math.abs(n))} em um mês.`,
  'alta-no-mes': `Subiu ${parte(n)} em um mês.`,
  'longe-da-maxima': `Está ${parte(Math.abs(n))} abaixo do maior preço dos últimos 12 meses.`,
  'concentracao': `É ${parte(n)} da sua carteira. Se cair 10%, a carteira cai ${decimal(n / 10, 1)}%.`,
})[tipo]

export function PontosDeAtencao({ pontos }: { pontos: PontoDeAtencao[] }) {
  return (
    <Cartao titulo="Pontos de atenção">
      {pontos.length === 0 ? <p className="suave">Nada fora do comum nos seus ativos.</p> : (
        <ul className="pontos">
          {pontos.map(p => <li key={p.ticker + p.tipo}><Monograma ticker={p.ticker} /><span><a href={`#/ativos/${p.ticker}`}>{p.ticker}</a><small>{explicar(p)}</small></span></li>)}
        </ul>
      )}
      <p className="fontes">Aparece aqui o que variou 10% em um mês, está 20% abaixo da máxima do ano ou passa de 40% da carteira. São fatos para você olhar, não recomendação de compra ou venda.</p>
    </Cartao>
  )
}
