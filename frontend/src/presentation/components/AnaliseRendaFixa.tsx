import { useMemo, useState } from 'react'
import { LIMITE_DE_VIRADA, liderancas, pontoDeVirada, testarCenarios } from '../../domain/analise-renda-fixa.ts'
import { type Cenario, evolucao, type Resultado, type RendaFixa } from '../../domain/calculadoras.ts'
import { hojeEmSaoPaulo } from '../../domain/regras.ts'
import { dataCheia, decimal, preco, precoComSinal, reaisComSinal, reaisInteiros } from '../formatters/formato.ts'
import { ganhoReal, meses, porQue, prosEContras } from '../textos/renda-fixa.ts'
import { Abas } from './Abas.tsx'
import { Cartao } from './Cartao.tsx'
import { GraficoComparacao } from './GraficoComparacao.tsx'

type Linha = Resultado<RendaFixa & { id: number }>
const cor = (id: number) => `var(--serie-${((id - 1) % 8) + 1})`

function daquiAMeses(n: number) {
  const [a, m, d] = hojeEmSaoPaulo().split('-').map(Number)
  const ultimo = new Date(Date.UTC(a, m + n, 0)).getUTCDate()
  return new Date(Date.UTC(a, m - 1 + n, Math.min(d, ultimo))).toISOString().slice(0, 10)
}

function GraficoRendaFixa({ resultado, cenario }: { resultado: Linha[]; cenario: Cenario }) {
  const [modo, setModo] = useState<'rendimento' | 'diferenca'>('rendimento')
  const [melhor] = resultado
  const series = resultado.map(r => ({ r, valores: evolucao(r, cenario) }))
  const datas = Array.from({ length: cenario.meses + 1 }, (_, i) => daquiAMeses(i))
  const quando = (i: number) => (i === 0 ? 'Hoje' : `Saindo em ${meses(i)}, em ${dataCheia(datas[i])}`)
  const comparar = modo === 'diferenca' && resultado.length > 1
  return (
    <Cartao titulo="Rendimento mês a mês" acao={resultado.length > 1 && <Abas rotulo="O que mostrar" valor={modo} aoMudar={setModo}
      opcoes={[{ nome: 'Rendimento', valor: 'rendimento' }, { nome: 'Diferença', valor: 'diferenca' }]} />}>
      <GraficoComparacao datas={datas} altura={320}
        linhas={series.map(({ r, valores }) => ({ id: String(r.id), nome: r.nome, cor: cor(r.id), valores: valores.map((v, i) => v - (comparar ? series[0].valores[i] : cenario.valor)) }))}
        reais={comparar ? { leitura: precoComSinal, eixo: reaisComSinal } : { leitura: preco, eixo: reaisInteiros }}
        titulo={i => <>{quando(i)}: {comparar ? `quanto cada um fica acima ou abaixo de ${melhor.nome}` : 'quanto cada um já rendeu, descontado o imposto'}</>}
        descricao={comparar ? `Diferença de cada investimento para ${melhor.nome}, em reais.` : 'Rendimento líquido de cada investimento, em reais.'} />
      <p className="suave">{cenario.meses >= 6 && resultado.some(r => r.imposto === 'regressivo') && 'Os degraus são as quedas do IR regressivo em 6, 12 e 24 meses. '}Supõe sair sem perda, o que nem sempre dá: veja os contras abaixo.</p>
    </Cartao>
  )
}

function Resumo({ resultado, cenario }: { resultado: Linha[]; cenario: Cenario }) {
  // A virada testa dezenas de cenários; só refaz quando algum número muda.
  const chave = JSON.stringify([resultado.map(r => [r.id, r.tipo, r.taxa, r.imposto]), cenario])
  const { trechos, cenarios, juros, inflacao } = useMemo(() => ({
    trechos: liderancas(resultado, cenario), cenarios: testarCenarios(resultado, cenario),
    juros: pontoDeVirada(resultado, cenario, 'juros'), inflacao: pontoDeVirada(resultado, cenario, 'inflacao'),
  }), [chave])
  const [melhor, segundo] = resultado
  const nome = (id: number) => resultado.find(r => r.id === id)!.nome
  const diferenca = segundo ? melhor.liquido - segundo.liquido : 0
  const virada = (v: typeof juros, taxa: string) => v && <li>Se o {taxa} médio for de {decimal(v.media)}% ao ano ({decimal(Math.abs(v.pontos))} {Math.abs(v.pontos) <= 1 ? 'ponto' : 'pontos'} {v.pontos < 0 ? 'menor' : 'maior'}), <b>{nome(v.id)}</b> passa à frente.</li>

  return <>
    <Cartao titulo={segundo ? `Por que ${melhor.nome} rende mais` : `Resumo de ${melhor.nome}`}>
      <ul className="motivos">
        {segundo && diferenca >= 0.01 && <li>{porQue(melhor, segundo)}</li>}
        <li>{ganhoReal(melhor, cenario)}</li>
        {segundo && diferenca < cenario.valor * 0.01 && <li>A diferença é pequena: {preco(diferenca)} em {meses(cenario.meses)}. Garantia e facilidade de resgate podem pesar mais que ela.</li>}
        {trechos.length > 1 && <li>Para quem sair antes, muda: {trechos.map((t, i) => <span key={t.de}>{i > 0 && '; '}<b>{nome(t.id)}</b> rende mais {t.de === t.ate ? `no mês ${t.de}` : i === 0 ? `até o mês ${t.ate}` : `do mês ${t.de} ao ${t.ate}`}</span>)}.</li>}
      </ul>
      <div className="pros-e-contras">
        {resultado.map(r => {
          const { pros, contras } = prosEContras(r, cenario)
          return (
            <section key={r.id} aria-label={`Prós e contras de ${r.nome}`}>
              <h3><i style={{ background: cor(r.id) }} />{r.nome}</h3>
              <h4>A favor</h4><ul className="a-favor">{pros.map(t => <li key={t}>{t}</li>)}</ul>
              <h4>Contra</h4><ul className="contra">{contras.map(t => <li key={t}>{t}</li>)}</ul>
            </section>
          )
        })}
      </div>
    </Cartao>

    <Cartao titulo="E se o cenário mudar?">
      <div className="rolar sem-margem">
        <table className="tabela cenarios" aria-label="Cenários">
          <thead><tr><th scope="col">Quanto você recebe</th>{cenarios.map(k => <th key={k.nome} scope="col">{k.nome}</th>)}</tr></thead>
          <tbody>{resultado.map(r => (
            <tr key={r.id}><th scope="row">{r.nome}</th>{cenarios.map(k => (
              <td key={k.nome}>{segundo && k.vencedor === r.id ? <b>{preco(k.liquidos.get(r.id)!)}<small>rende mais</small></b> : preco(k.liquidos.get(r.id)!)}</td>
            ))}</tr>
          ))}</tbody>
        </table>
      </div>
      {segundo && (juros || inflacao
        ? <ul className="motivos">{virada(juros, 'CDI')}{virada(inflacao, 'IPCA')}</ul>
        : <p>Nem {LIMITE_DE_VIRADA} pontos a mais ou a menos nos juros ou na inflação tirariam {melhor.nome} do primeiro lugar.</p>)}
      <p className="suave">Cada coluna muda só um número de cada vez. Na vida real, juros e inflação costumam se mover juntos.</p>
    </Cartao>
  </>
}

export function AnaliseRendaFixa({ resultado, cenario }: { resultado: Linha[]; cenario: Cenario }) {
  return <><GraficoRendaFixa resultado={resultado} cenario={cenario} /><Resumo resultado={resultado} cenario={cenario} /></>
}
