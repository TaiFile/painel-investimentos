import { useState } from 'react'
import { useRendaFixa } from '../../application/useMercado.ts'
import type { Aplicacao, RendaFixa as Dados, ValorConferido } from '../../domain/modelos.ts'
import { hojeEmSaoPaulo, lerNumero } from '../../domain/regras.ts'
import { Abas } from '../components/Abas.tsx'
import { Ajuda } from '../components/Ajuda.tsx'
import { Cartao } from '../components/Cartao.tsx'
import { ColunasDeGanho, type Passo } from '../components/ColunasDeGanho.tsx'
import { Dialogo } from '../components/Dialogo.tsx'
import { Variacao } from '../components/Variacao.tsx'
import { dataCheia, dataCurta, decimal, useDinheiro } from '../formatters/formato.ts'

type Conferir = (v: ValorConferido) => Promise<unknown>

/** Tesouro, contas que rendem e cofrinhos, lidos dos bancos da pessoa. */
export function RendaFixa({ versao, conferir }: { versao: number; conferir: Conferir }) {
  const { dados: r, erro } = useRendaFixa(versao)
  const [aberto, setAberto] = useState<Aplicacao | null>(null)
  if (erro) return <p className="aviso" role="alert">{erro}</p>
  if (!r) return <p className="suave" role="status">Abrindo a renda fixa…</p>
  if (r.aplicacoes.length === 0) return (
    <section className="cartao vazio">
      <h2>{r.ligada ? 'Nada para mostrar ainda' : 'Conecte seus bancos'}</h2>
      <p className="suave">{r.ligada ? 'Seus bancos ainda não foram lidos ou não informaram renda fixa. Veja o “?” no topo da página.'
        : 'Para ver Tesouro, contas que rendem e cofrinhos, coloque as chaves da Pluggy no arquivo .env. O passo a passo está no README.'}</p>
    </section>
  )
  return <>
    <Resumo r={r} />
    <Cartao titulo="Onde está o seu dinheiro">
      <ul className="aplicacoes">{r.aplicacoes.map(a => <Item key={a.id} a={a} dia={r.dia} corrigir={() => setAberto(a)} />)}</ul>
      <p className="fontes">Valores antes do imposto de renda, a não ser quando o banco já desconta.</p>
    </Cartao>
    {aberto && <Corrigir a={aberto} conferir={conferir} aoFechar={() => setAberto(null)} />}
  </>
}

function Resumo({ r }: { r: Dados }) {
  const { reais, comSinal } = useDinheiro()
  const [passo, setPasso] = useState<Passo>('dia')
  const nomeDoDia = r.dia === hojeEmSaoPaulo() ? 'Hoje' : r.dia ? `No dia ${dataCurta(r.dia)}` : 'No dia'
  return (
    <section className="cartao">
      <div className="controles">
        <div className="com-ajuda">
          <h2>Quanto rendeu</h2>
          <Ajuda sobre="este rendimento">Conta: o que o banco creditou. Tesouro: quanto o preço oficial mudou, então pode cair em alguns dias. O de cada dia sai no dia útil seguinte. Cofrinho: calculado pelo CDI. Depósitos e retiradas não contam.</Ajuda>
        </div>
        {r.dias.length > 0 && <Abas<Passo> rotulo="Rendimento por" valor={passo} aoMudar={setPasso} opcoes={[{ nome: 'Por dia', valor: 'dia' }, { nome: 'Por mês', valor: 'mes' }]} />}
      </div>
      <dl className="resumo-ganhos">
        <div><dt>Você tem</dt><dd>{reais(r.total)}</dd></div>
        <div><dt>{nomeDoDia}</dt><dd><Variacao n={r.ganhoDia}>{comSinal(r.ganhoDia)}</Variacao></dd></div>
        <div><dt>Neste mês</dt><dd><Variacao n={r.ganhoMes}>{comSinal(r.ganhoMes)}</Variacao></dd></div>
      </dl>
      {r.dias.length > 0
        ? <ColunasDeGanho key={passo} passo={passo} dias="dias com rendimento" itens={passo === 'dia' ? r.dias.map(d => ({ quando: d.data, valor: d.valor })) : r.meses.map(m => ({ quando: m.mes, valor: m.valor }))} />
        : <p className="suave">O gráfico aparece a partir do primeiro dia de rendimento.</p>}
    </section>
  )
}

function Item({ a, dia, corrigir }: { a: Aplicacao; dia: string | null; corrigir: () => void }) {
  const { reais, comSinal } = useDinheiro()
  const cofrinho = a.percentualCdi !== null
  return (
    <li>
      <div>
        <b>{a.nome}</b>
        <small>{[a.instituicao, cofrinho ? `${decimal(a.percentualCdi!)}% do CDI` : a.taxa, a.vencimento && `vence em ${dataCheia(a.vencimento)}`].filter(Boolean).join(', ')}</small>
        {cofrinho && <small className={a.conferidoEm ? '' : 'conferir'}>{a.conferidoEm ? `Calculado a partir do valor de ${dataCheia(a.conferidoEm)}. ` : 'Valor calculado. Confira no app do banco. '}
          <button className="mais" onClick={corrigir} aria-label={`Corrigir ${a.nome}`}>Corrigir</button></small>}
      </div>
      <div className="num">
        <b>{reais(a.valor)}</b>
        <small>{dia ? <><Variacao n={a.ganhoMes}>{comSinal(a.ganhoMes)}</Variacao> no mês</> : `valor de ${dataCheia(a.em)}`}</small>
        <small>{comSinal(a.ganhoTotal)} desde {dataCheia(a.desde)}</small>
      </div>
    </li>
  )
}

function Corrigir({ a, conferir, aoFechar }: { a: Aplicacao; conferir: Conferir; aoFechar: () => void }) {
  return (
    <Dialogo titulo={`Corrigir ${a.nome}`} ajuda="Copie do app do banco. Depósitos e retiradas seguintes entram sozinhos." aoFechar={aoFechar}
      enviar={f => conferir({ aplicacao: a.id, valor: lerNumero(String(f.get('valor'))), percentualCdi: lerNumero(String(f.get('percentual'))) })}>
      {() => (
        <div className="campos">
          <label>Quanto tem hoje<input name="valor" required inputMode="decimal" placeholder="0,00" autoComplete="off" /></label>
          <label>Rende quanto do CDI, em %<input name="percentual" required inputMode="decimal" defaultValue={decimal(a.percentualCdi!)} autoComplete="off" /></label>
        </div>
      )}
    </Dialogo>
  )
}
