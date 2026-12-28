import type { Painel } from '../../domain/modelos.ts'
import { concentracao } from '../../domain/regras.ts'
import { BarrasResultado } from '../components/BarrasResultado.tsx'
import { Cartao } from '../components/Cartao.tsx'
import { CartaoDivisao } from '../components/CartaoDivisao.tsx'
import { parte, useDinheiro } from '../formatters/formato.ts'

const uma = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

export function Analise({ painel }: { painel: Painel }) {
  const { reais } = useDinheiro()
  const c = concentracao(painel.posicoes)
  if (!c) return <p className="suave">A análise aparece quando houver preços gravados.</p>
  return (
    <div className="grade-analise">
      <Cartao titulo="Quanto você depende de um só ativo">
        <p className="total">{parte(c.pesoMaior * 100)}</p>
        <p>está em <a href={`#/ativos/${c.maior.ticker}`}>{c.maior.ticker}</a>, seu maior ativo. Se ele cair 10%, a carteira perde cerca de {reais(c.maior.valor! * 0.1)}, ou {uma.format(c.pesoMaior * 10)}%.</p>
        <div className="medidor" role="img" aria-label={`Equivale a ${uma.format(c.equivalentes)} de ${c.quantidade} ativos`}>
          {Array.from({ length: c.quantidade }, (_, i) => <i key={i}><b style={{ width: `${Math.max(0, Math.min(1, c.equivalentes - i)) * 100}%` }} /></i>)}
        </div>
        <p className="suave">Você tem {c.quantidade} ativos. Pelo peso de cada um, é como ter {uma.format(c.equivalentes)} do mesmo tamanho. Quanto mais perto de {c.quantidade}, mais dividido está o dinheiro.</p>
        <p className="suave">ETFs já reúnem vários investimentos por dentro, e essa conta não considera isso.</p>
      </Cartao>
      <CartaoDivisao posicoes={painel.posicoes} total={painel.valor} />
      <Cartao titulo="Resultado de cada ativo desde a compra" className="largo"><BarrasResultado posicoes={painel.posicoes} /></Cartao>
    </div>
  )
}
