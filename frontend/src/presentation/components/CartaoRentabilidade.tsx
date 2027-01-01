import { useState } from 'react'
import { useRentabilidade } from '../../application/useMercado.ts'
import type { PeriodoRentabilidade, Rentabilidade } from '../../domain/modelos.ts'
import { rentabilidadeDesde } from '../../domain/regras.ts'
import { dataCheia, parte, pct, pctEixo, useDinheiro } from '../formatters/formato.ts'
import { Abas } from './Abas.tsx'
import { Ajuda } from './Ajuda.tsx'
import { GraficoLinha } from './GraficoLinha.tsx'
import { Variacao } from './Variacao.tsx'

const PERIODOS: { nome: string; valor: PeriodoRentabilidade }[] = [{ nome: '1 mês', valor: '1m' }, { nome: '6 meses', valor: '6m' }, { nome: 'No ano', valor: 'ano' }, { nome: '12 meses', valor: '12m' }]

/** Tudo o que está investido, na bolsa e na renda fixa, contra o CDI. */
export function CartaoRentabilidade({ versao }: { versao: number }) {
  const [periodo, setPeriodo] = useState<PeriodoRentabilidade>('12m')
  const { dados, erro } = useRentabilidade(versao)
  if (dados && !dados.rentabilidade && dados.semPreco.length === 0) return null
  return (
    <section className="cartao">
      <div className="controles">
        <div className="com-ajuda">
          <h2>Rentabilidade</h2>
          <Ajuda sobre="a rentabilidade">Quanto o seu dinheiro rendeu na bolsa, no Tesouro e nos cofrinhos, antes do imposto. Depositar ou resgatar não muda a linha. Dinheiro parado em conta e investimentos desligados ficam de fora, e títulos que você já vendeu ou que venceram também. O preço do Tesouro sai no dia útil seguinte.</Ajuda>
        </div>
        {dados?.rentabilidade && <Abas rotulo="Período da rentabilidade" valor={periodo} aoMudar={setPeriodo} opcoes={PERIODOS} />}
      </div>
      {erro && !dados ? <p className="aviso" role="alert">{erro}</p>
        : !dados ? <p className="suave" role="status">Calculando a rentabilidade…</p>
        : dados.rentabilidade && <Grafico r={rentabilidadeDesde(dados.rentabilidade, periodo)} />}
      {dados && dados.semPreco.length > 0 && <p className="suave">Sem preço agora, fora da conta: {dados.semPreco.join(', ')}.</p>}
    </section>
  )
}

function Grafico({ r }: { r: Rentabilidade }) {
  const { reais, comSinal } = useDinheiro()
  const [carteira, cdi] = [r.carteira.at(-1)!, r.cdi.at(-1)!]
  return <>
    <div className="rentabilidade">
      <p className="total">{reais(r.vale)}</p>
      <p><b><Variacao n={r.ganho.at(-1)!}>{comSinal(r.ganho.at(-1)!)}</Variacao></b> <b><Variacao n={carteira}>{pct(carteira)}</Variacao></b>
        {/* Com perda, "−20% do CDI" não diz nada. */}
        <span className="etiqueta-cdi">{carteira > 0 && cdi > 0 ? `${parte((carteira / cdi) * 100)} do CDI` : `CDI: ${pct(cdi)}`}</span></p>
    </div>
    <GraficoLinha datas={r.datas} altura={280} eixo={pctEixo} descricao="Rentabilidade da carteira e do CDI."
      series={[{ nome: 'Seus investimentos', valores: r.carteira, tom: 'principal' }, { nome: 'CDI', valores: r.cdi, tom: 'indice' }]}
      ler={i => <>Até {dataCheia(r.datas[i])}: <b>{pct(r.carteira[i])}</b> ({comSinal(r.ganho[i])}). O CDI rendeu {pct(r.cdi[i])}.</>} />
  </>
}
