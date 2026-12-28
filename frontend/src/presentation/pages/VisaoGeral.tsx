import type { Painel } from '../../domain/modelos.ts'
import { Cartao } from '../components/Cartao.tsx'
import { CartaoDivisao } from '../components/CartaoDivisao.tsx'
import { CartaoPatrimonio } from '../components/CartaoPatrimonio.tsx'
import { DestaquesDoDia } from '../components/DestaquesDoDia.tsx'
import { ResumoDoDia } from '../components/ResumoDoDia.tsx'
import { TabelaPosicoes } from '../components/TabelaPosicoes.tsx'

export function VisaoGeral({ painel }: { painel: Painel }) {
  return (
    <div className="grade-geral">
      <div>
        <CartaoPatrimonio painel={painel} />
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
