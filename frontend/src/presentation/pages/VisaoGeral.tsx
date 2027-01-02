import type { Painel, Provento } from '../../domain/modelos.ts'
import { Cartao } from '../components/Cartao.tsx'
import { CartaoComparacao } from '../components/CartaoComparacao.tsx'
import { CartaoContribuicao } from '../components/CartaoContribuicao.tsx'
import { CartaoDivisao } from '../components/CartaoDivisao.tsx'
import { CartaoGanho } from '../components/CartaoGanho.tsx'
import { CartaoPatrimonio } from '../components/CartaoPatrimonio.tsx'
import { CartaoRenda } from '../components/CartaoRenda.tsx'
import { CartaoRentabilidade } from '../components/CartaoRentabilidade.tsx'
import { DestaquesDoDia } from '../components/DestaquesDoDia.tsx'
import { ResumoDoDia } from '../components/ResumoDoDia.tsx'
import { TabelaPosicoes } from '../components/TabelaPosicoes.tsx'

interface Props { painel: Painel; proventos: Provento[]; versao: number }

export function VisaoGeral({ painel, proventos, versao }: Props) {
  return (
    <div className="grade-geral">
      <div>
        <CartaoRentabilidade versao={versao} />
        <CartaoPatrimonio painel={painel} />
        <div className="grade-respostas">
          <CartaoGanho painel={painel} />
          <CartaoComparacao data={painel.data!} versao={versao} />
          <CartaoRenda proventos={proventos} />
          <CartaoContribuicao posicoes={painel.posicoes} />
        </div>
        <Cartao titulo="Seus ativos" acao={<a className="mais" href="#/ativos">Ver em detalhes</a>}><TabelaPosicoes posicoes={painel.posicoes} /></Cartao>
      </div>
      <div>
        <CartaoDivisao posicoes={painel.posicoes} total={painel.valor} />
        <DestaquesDoDia posicoes={painel.posicoes} />
        <ResumoDoDia resumo={painel.resumo} />
      </div>
    </div>
  )
}
