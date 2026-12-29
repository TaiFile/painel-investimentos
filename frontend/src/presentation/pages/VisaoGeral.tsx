import type { Operacao, Painel, Provento } from '../../domain/modelos.ts'
import { Cartao } from '../components/Cartao.tsx'
import { CartaoComparacao } from '../components/CartaoComparacao.tsx'
import { CartaoContribuicao } from '../components/CartaoContribuicao.tsx'
import { CartaoDivisao } from '../components/CartaoDivisao.tsx'
import { CartaoGanho } from '../components/CartaoGanho.tsx'
import { CartaoPatrimonio } from '../components/CartaoPatrimonio.tsx'
import { CartaoRenda } from '../components/CartaoRenda.tsx'
import { DestaquesDoDia } from '../components/DestaquesDoDia.tsx'
import { ResumoDoDia } from '../components/ResumoDoDia.tsx'
import { TabelaPosicoes } from '../components/TabelaPosicoes.tsx'

interface Props { painel: Painel; operacoes: Operacao[]; proventos: Provento[]; versao: number }

export function VisaoGeral({ painel, operacoes, proventos, versao }: Props) {
  return (
    <div className="grade-geral">
      <div>
        <CartaoPatrimonio painel={painel} />
        <div className="grade-respostas">
          <CartaoGanho painel={painel} />
          <CartaoComparacao data={painel.data!} versao={versao} />
          <CartaoRenda proventos={proventos} operacoes={operacoes} />
          <CartaoContribuicao posicoes={painel.posicoes} />
        </div>
        <Cartao titulo="Seus ativos"><TabelaPosicoes posicoes={painel.posicoes} /></Cartao>
      </div>
      <div>
        <CartaoDivisao posicoes={painel.posicoes} total={painel.valor} />
        <DestaquesDoDia posicoes={painel.posicoes} />
        <ResumoDoDia resumo={painel.resumo} />
      </div>
    </div>
  )
}
