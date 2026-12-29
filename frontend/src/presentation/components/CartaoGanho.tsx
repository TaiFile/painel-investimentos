import type { Painel } from '../../domain/modelos.ts'
import { useDinheiro } from '../formatters/formato.ts'
import { Cartao } from './Cartao.tsx'
import { Variacao } from './Variacao.tsx'

/** Tudo que a carteira rendeu, num número só, e de onde veio. */
export function CartaoGanho({ painel: p }: { painel: Painel }) {
  const { comSinal } = useDinheiro()
  const total = p.resultado + p.proventos + p.lucroRealizado
  return (
    <Cartao titulo="Seu resultado de verdade">
      <p className="destaque"><Variacao n={total}>{comSinal(total)}</Variacao></p>
      <dl className="parcelas">
        <div><dt>Valorização do que você tem</dt><dd>{comSinal(p.resultado)}</dd></div>
        <div><dt>Rendimentos que caíram na conta</dt><dd>{comSinal(p.proventos)}</dd></div>
        {p.lucroRealizado !== 0 && <div><dt>Vendas já feitas</dt><dd>{comSinal(p.lucroRealizado)}</dd></div>}
      </dl>
    </Cartao>
  )
}
