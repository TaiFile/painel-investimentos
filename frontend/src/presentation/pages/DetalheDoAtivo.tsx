import { useAtivo } from '../../application/useAtivo.ts'
import type { Acoes } from '../../application/usePainel.ts'
import type { Painel } from '../../domain/modelos.ts'
import { juntarLancamentos } from '../../domain/regras.ts'
import { Cartao } from '../components/Cartao.tsx'
import { GraficoLinha } from '../components/GraficoLinha.tsx'
import { ListaLancamentos } from '../components/ListaLancamentos.tsx'
import { Variacao } from '../components/Variacao.tsx'
import { dataCheia, parte, pct, preco, qtd, useDinheiro } from '../formatters/formato.ts'

export function DetalheDoAtivo({ ticker, versao, painel, acoes }: { ticker: string; versao: number; painel: Painel; acoes: Acoes }) {
  const { ativo, erro } = useAtivo(ticker, versao)
  const { reais, comSinal } = useDinheiro()
  const p = painel.posicoes.find(x => x.ticker === ticker)
  if (erro) return <p className="aviso" role="alert">{erro} <a href="#/ativos">Ver todos os ativos</a></p>
  if (!ativo) return <p className="suave" role="status">Abrindo {ticker}…</p>
  const recebido = ativo.proventos.reduce((s, x) => s + x.valor, 0)

  return (
    <div className="pilha">
      <a className="voltar" href="#/ativos">Todos os ativos</a>
      <section className="cartao">
        <div className="topo-patrimonio">
          <div>
            <h2>{ativo.nome}</h2>
            <p className="total">{p?.preco ? preco(p.preco) : 'Sem preço'}</p>
            {p?.diaPct != null && <p className="no-dia"><Variacao n={p.diaPct}>{pct(p.diaPct)}</Variacao> no dia</p>}
          </div>
          <dl className="fatos">
            {p ? <>
              <div><dt>Você tem</dt><dd>{qtd(p.quantidade)}<small>pagou {preco(p.precoMedio)} em média</small></dd></div>
              <div><dt>Vale</dt><dd>{p.valor === null ? '–' : <>{reais(p.valor)}<small>{parte((p.valor / painel.valor) * 100)} da carteira</small></>}</dd></div>
              <div><dt>Resultado</dt><dd>{p.resultado === null ? '–' : <><Variacao n={p.resultado}>{comSinal(p.resultado)}</Variacao><small>{pct(p.resultadoPct!, 1)}</small></>}</dd></div>
            </> : <div><dt>Situação</dt><dd>Fora da carteira</dd></div>}
            <div><dt>Rendimentos</dt><dd>{reais(recebido)}</dd></div>
          </dl>
        </div>
        {ativo.precos.length < 2 ? <p className="suave">O gráfico de preço aparece quando houver dois dias gravados.</p>
          : <GraficoLinha datas={ativo.precos.map(x => x.data)} descricao={`Preço de ${ticker}.`} eixo={preco}
              series={[{ nome: 'Preço', valores: ativo.precos.map(x => x.preco), tom: 'principal' }]}
              ler={i => <>Em {dataCheia(ativo.precos[i].data)}: <b>{preco(ativo.precos[i].preco)}</b></>} />}
      </section>
      <Cartao titulo="Movimentações"><ListaLancamentos lancamentos={juntarLancamentos(ativo.operacoes, ativo.proventos)} acoes={acoes} /></Cartao>
    </div>
  )
}
