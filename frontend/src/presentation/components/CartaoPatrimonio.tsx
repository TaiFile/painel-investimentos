import { useState } from 'react'
import type { Painel } from '../../domain/modelos.ts'
import { PERIODOS, recortar, rentabilidade } from '../../domain/regras.ts'
import { dataCheia, pct, useDinheiro } from '../formatters/formato.ts'
import { Abas } from './Abas.tsx'
import { BarrasResultado } from './BarrasResultado.tsx'
import { GraficoLinha } from './GraficoLinha.tsx'
import { Variacao } from './Variacao.tsx'

const inteiro = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

export function CartaoPatrimonio({ painel: p }: { painel: Painel }) {
  const [modo, setModo] = useState<'valor' | 'rentabilidade'>('valor')
  const [dias, setDias] = useState(Infinity)
  const { reais, comSinal, escondido } = useDinheiro()
  const pontos = recortar(p.historico, dias)
  const rent = rentabilidade(pontos)
  const datas = pontos.map(x => x.data)

  return (
    <section className="cartao">
      <div className="topo-patrimonio">
        <div>
          <h2>Carteira de bolsa</h2>
          <p className="total">{reais(p.valor)}</p>
          {p.diaValor !== null && p.diaPct !== null && (
            <p className="no-dia"><Variacao n={p.diaValor}>{comSinal(p.diaValor)} ({pct(p.diaPct)})</Variacao> no dia
              {p.ibovespaPct !== null && <span className="suave">. Ibovespa: {pct(p.ibovespaPct)}</span>}</p>
          )}
        </div>
        <dl className="fatos">
          <div><dt>Investido</dt><dd>{reais(p.investido)}</dd></div>
          <div><dt>Desde as compras</dt><dd><Variacao n={p.resultado}>{comSinal(p.resultado)}</Variacao> <span className="suave">({pct(p.resultadoPct, 1)})</span></dd></div>
          <div><dt>Rendimentos</dt><dd>{reais(p.proventos)}</dd></div>
          <div><dt>Lucro em vendas</dt><dd>{comSinal(p.lucroRealizado)}</dd></div>
        </dl>
      </div>
      {p.semPrecoDoDia.length > 0 && <p className="aviso">Sem preço deste dia para {p.semPrecoDoDia.join(', ')}. A variação do dia não inclui {p.semPrecoDoDia.length > 1 ? 'esses ativos' : 'esse ativo'}.</p>}

      {datas.length < 2 ? (
        <div className="espera">
          <h3>Resultado de cada ativo desde a compra</h3>
          <BarrasResultado posicoes={p.posicoes} />
          <p className="suave">O gráfico de evolução entra aqui quando houver dois dias gravados.</p>
        </div>
      ) : <>
        <div className="controles">
          <Abas rotulo="O que mostrar" valor={modo} aoMudar={setModo} opcoes={[{ nome: 'Valor', valor: 'valor' }, { nome: 'Comparar com o Ibovespa', valor: 'rentabilidade' }]} />
          <Abas rotulo="Período" valor={dias} aoMudar={setDias} opcoes={PERIODOS.map(x => ({ nome: x.nome, valor: x.dias }))} />
        </div>
        {modo === 'valor'
          ? <GraficoLinha datas={datas} descricao="Valor da carteira e total investido." eixo={n => (escondido ? '••••' : inteiro.format(n))}
              series={[{ nome: 'Valor', valores: pontos.map(x => x.valor), tom: 'principal' }, { nome: 'Investido', valores: pontos.map(x => x.investido), tom: 'apoio' }]}
              ler={i => <>Em {dataCheia(datas[i])}: <b>{reais(pontos[i].valor)}</b>, com {reais(pontos[i].investido)} investidos.</>} />
          : <GraficoLinha datas={datas} descricao="Rentabilidade acumulada da carteira e do Ibovespa." eixo={n => pct(n, 1)}
              series={[{ nome: 'Sua carteira', valores: rent.map(x => x.carteira), tom: 'principal' }, { nome: 'Ibovespa', valores: rent.map(x => x.ibovespa), tom: 'apoio' }]}
              ler={i => <>De {dataCheia(datas[0])} a {dataCheia(datas[i])}: carteira <b>{pct(rent[i].carteira)}</b>, Ibovespa {pct(rent[i].ibovespa)}. Só conta os dias gravados.</>} />}
      </>}
    </section>
  )
}
