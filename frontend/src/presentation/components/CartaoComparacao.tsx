import { useComparacao } from '../../application/useMercado.ts'
import type { Comparacao } from '../../domain/modelos.ts'
import { dataCheia, useDinheiro } from '../formatters/formato.ts'
import { Cartao } from './Cartao.tsx'
import { Variacao } from './Variacao.tsx'

const UM_ANO = 365 * 864e5

export function CartaoComparacao({ data, versao }: { data: string; versao: number }) {
  const { dados, erro } = useComparacao(data, versao)
  const c = dados?.comparacao
  return (
    <Cartao titulo="Valeu a pena?">
      {erro ? <p className="suave">{erro}</p>
        : !dados ? <p className="suave" role="status">Calculando…</p>
        : !c ? <p className="suave">Aparece quando todos os seus ativos tiverem preço gravado.</p>
        : <Barras c={c} />}
    </Cartao>
  )
}

function Barras({ c }: { c: Comparacao }) {
  const { reais, comSinal } = useDinheiro()
  const linhas = [{ nome: 'Sua carteira', ganho: c.carteira }, { nome: 'Se fosse no CDI', ganho: c.cdi }, { nome: 'Se fosse no Ibovespa', ganho: c.ibovespa }]
  const maior = Math.max(...linhas.map(l => Math.abs(l.ganho ?? 0)), 0.01)
  const diferenca = c.cdi === null ? null : c.carteira - c.cdi
  return (
    <>
      <ul className="versus">
        {linhas.map(l => (
          <li key={l.nome}>
            <span>{l.nome}</span>
            {l.ganho === null ? <span className="suave">sem dados agora</span> : <b className="num"><Variacao n={l.ganho}>{comSinal(l.ganho)}</Variacao></b>}
            <i className={(l.ganho ?? 0) < 0 ? 'perda' : ''} style={{ width: `${(Math.abs(l.ganho ?? 0) / maior) * 100}%` }} />
          </li>
        ))}
      </ul>
      {diferenca !== null && <p>Sua carteira está <b>{reais(Math.abs(diferenca))} {diferenca >= 0 ? 'acima' : 'abaixo'}</b> do CDI.</p>}
      <p className="suave">Mesmo dinheiro, nos mesmos dias, desde {dataCheia(c.desde)}. Antes do imposto.
        {Date.parse(c.data) - Date.parse(c.desde) < UM_ANO && ' Menos de um ano é pouco tempo para tirar conclusão.'}</p>
    </>
  )
}
