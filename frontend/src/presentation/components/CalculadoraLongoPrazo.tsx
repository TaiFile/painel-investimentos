import { useState } from 'react'
import { useTaxas } from '../../application/useMercado.ts'
import { longoPrazo } from '../../domain/calculadoras.ts'
import { hojeEmSaoPaulo, lerNumero } from '../../domain/regras.ts'
import { decimal, preco, reaisInteiros } from '../formatters/formato.ts'
import { CampoNumero } from './CampoNumero.tsx'
import { Cartao } from './Cartao.tsx'
import { GraficoLinha } from './GraficoLinha.tsx'

const noAno = (n: number) => (n === 0 ? 'Hoje' : n === 1 ? 'Daqui a 1 ano' : `Daqui a ${n} anos`)

export function CalculadoraLongoPrazo() {
  const taxas = useTaxas()
  const [inicial, setInicial] = useState('1.000')
  const [aporte, setAporte] = useState('300')
  const [taxa, setTaxa] = useState('10')
  const [anos, setAnos] = useState('20')
  const [inflacaoDigitada, setInflacao] = useState<string | null>(null)
  const [corrigirAporte, setCorrigir] = useState(false)
  // Sugere a inflação atual até a pessoa digitar outra.
  const inflacao = inflacaoDigitada ?? decimal(taxas?.ipca12m ?? 4)

  const n = { inicial: lerNumero(inicial), aporte: lerNumero(aporte), taxa: lerNumero(taxa), anos: lerNumero(anos), inflacao: lerNumero(inflacao) }
  const problema =
    !(n.inicial >= 0 && n.aporte >= 0 && n.inicial <= 1e9 && n.aporte <= 1e8) ? 'Confira o valor inicial e o aporte. Use zero se não houver.'
      : !(n.inicial + n.aporte > 0) ? 'Informe um valor inicial ou um aporte.'
        : !(Number.isInteger(n.anos) && n.anos >= 1 && n.anos <= 60) ? 'O prazo vai de 1 a 60 anos, sem casas decimais.'
          : !(n.taxa > -100 && n.taxa <= 100 && n.inflacao > -100 && n.inflacao <= 100) ? 'Confira a rentabilidade e a inflação.' : null

  const plano = problema ? [] : longoPrazo({ ...n, corrigirAporte })
  const fim = plano.at(-1)
  const [ano, resto] = [Number(hojeEmSaoPaulo().slice(0, 4)), hojeEmSaoPaulo().slice(4).replace('02-29', '02-28')]

  return (
    <div className="grade-calculadora">
      <Cartao titulo="Seu plano">
        <div className="campos">
          <CampoNumero rotulo="Valor inicial" valor={inicial} aoMudar={setInicial} sufixo="R$" />
          <CampoNumero rotulo="Aporte por mês" valor={aporte} aoMudar={setAporte} sufixo="R$" />
          <CampoNumero rotulo="Rentabilidade" valor={taxa} aoMudar={setTaxa} sufixo="% ao ano" />
          <CampoNumero rotulo="Prazo" valor={anos} aoMudar={setAnos} sufixo="anos" />
          <CampoNumero rotulo="Inflação" valor={inflacao} aoMudar={setInflacao} sufixo="% ao ano" />
          <label className="marcar largo"><input type="checkbox" checked={corrigirAporte} onChange={e => setCorrigir(e.target.checked)} />Aumentar o aporte pela inflação todo ano</label>
        </div>
        {taxas?.selic != null && <p className="suave">Para comparar: a Selic hoje está em {decimal(taxas.selic)}% ao ano{taxas.ipca12m !== null && <> e a inflação dos últimos 12 meses foi de {decimal(taxas.ipca12m)}%</>}.</p>}
      </Cartao>
      {!fim ? <section className="cartao"><p className="aviso" role="alert">{problema}</p></section> : (
        <section className="cartao" aria-label="Resultado">
          <div className="topo-patrimonio">
            <div>
              <h2>{noAno(fim.ano)} você teria</h2>
              <p className="total">{preco(fim.total)}</p>
              <p className="no-dia">{preco(fim.real)} <span className="suave">em dinheiro de hoje</span></p>
            </div>
            <dl className="fatos">
              <div><dt>Você colocaria</dt><dd>{preco(fim.investido)}</dd></div>
              <div><dt>Rendimento</dt><dd>{preco(fim.total - fim.investido)}</dd></div>
            </dl>
          </div>
          <GraficoLinha datas={plano.map(a => `${ano + a.ano}${resto}`)} rotulo={i => String(ano + plano[i].ano)} passo="os anos"
            descricao="Total acumulado e valor investido por ano." eixo={reaisInteiros}
            series={[{ nome: 'Total', valores: plano.map(a => a.total), tom: 'principal' }, { nome: 'Investido', valores: plano.map(a => a.investido), tom: 'apoio' }]}
            ler={i => <>{noAno(plano[i].ano)}: <b>{preco(plano[i].total)}</b>, com {preco(plano[i].investido)} investidos.</>} />
          <details>
            <summary>Ver ano a ano</summary>
            <div className="rolar">
              <table className="tabela">
                <thead><tr><th scope="col">Ano</th><th scope="col">Investido</th><th scope="col">Total</th><th scope="col">Em dinheiro de hoje</th></tr></thead>
                <tbody>{plano.slice(1).map(a => <tr key={a.ano}><th scope="row">{ano + a.ano}</th><td>{reaisInteiros(a.investido)}</td><td>{reaisInteiros(a.total)}</td><td>{reaisInteiros(a.real)}</td></tr>)}</tbody>
              </table>
            </div>
          </details>
          <p className="suave">Simulação com rentabilidade igual todo ano, sem imposto nem taxas. Na vida real ela varia.</p>
        </section>
      )}
    </div>
  )
}
