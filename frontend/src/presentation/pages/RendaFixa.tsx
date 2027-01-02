import { useState } from 'react'
import { useRendaFixa } from '../../application/useMercado.ts'
import type { Aplicacao, CorrecaoDoCofrinho, RendaFixa as Dados } from '../../domain/modelos.ts'
import { hojeEmSaoPaulo, lerNumero } from '../../domain/regras.ts'
import { Abas } from '../components/Abas.tsx'
import { Ajuda } from '../components/Ajuda.tsx'
import { Cartao } from '../components/Cartao.tsx'
import { ColunasDeGanho, type Passo } from '../components/ColunasDeGanho.tsx'
import { Dialogo } from '../components/Dialogo.tsx'
import { Variacao } from '../components/Variacao.tsx'
import { dataCheia, dataCurta, decimal, proximasTaxas, taxaDe, useDinheiro } from '../formatters/formato.ts'

type Corrigir = (c: CorrecaoDoCofrinho) => Promise<unknown>

/** Tesouro, contas que rendem e cofrinhos, lidos dos bancos da pessoa. */
export function RendaFixa({ versao, corrigir }: { versao: number; corrigir: Corrigir }) {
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
    {aberto && <CorrigirCofrinho a={aberto} corrigir={corrigir} aoFechar={() => setAberto(null)} />}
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
          <Ajuda sobre="este rendimento">Conta: o que o banco creditou. Tesouro: quanto o preço oficial mudou, então pode cair em alguns dias. O de cada dia sai no dia útil seguinte. Cofrinho: calculado pelo CDI e pela taxa que você informar, porque o banco não conta nenhum dos dois. Depósitos e retiradas não contam.</Ajuda>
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
  const hoje = hojeEmSaoPaulo()
  const semTaxa = cofrinho && a.taxas.length === 0
  return (
    <li>
      <div>
        <b>{a.nome}</b>
        <small>{[a.instituicao, taxaDe(a, hoje), ...proximasTaxas(a, hoje), a.vencimento && `vence em ${dataCheia(a.vencimento)}`].filter(Boolean).join(', ')}</small>
        {cofrinho && <small className={semTaxa ? 'conferir' : ''}>{semTaxa ? 'O banco não informa a taxa. Veja no app dele e corrija. ' : a.conferidoEm ? `Calculado a partir do valor de ${dataCheia(a.conferidoEm)}. ` : 'Valor calculado pela taxa. '}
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

/** null em branco. O que não é número avisa, em vez de ser ignorado. */
function numeroOuNada(f: FormData, campo: string) {
  const texto = String(f.get(campo)).trim()
  if (!texto) return null
  const n = lerNumero(texto)
  if (!Number.isFinite(n)) throw new Error(`Não entendi “${texto}”. Use só números, como 1.234,56.`)
  return n
}

function CorrigirCofrinho({ a, corrigir, aoFechar }: { a: Aplicacao; corrigir: Corrigir; aoFechar: () => void }) {
  return (
    <Dialogo titulo={`Corrigir ${a.nome}`} ajuda="Copie do app do banco e preencha só o que quer mudar. O histórico é recalculado." aoFechar={aoFechar}
      enviar={async f => corrigir({ aplicacao: a.id, percentualCdi: numeroOuNada(f, 'percentual'), limite: numeroOuNada(f, 'limite'), desde: String(f.get('desde')) || null, valor: numeroOuNada(f, 'valor') })}>
      {() => (
        <div className="campos do-topo">
          <label>Taxa, em % do CDI<input name="percentual" inputMode="decimal" placeholder={`Agora: ${decimal(a.percentualCdi!)}`} autoComplete="off" /></label>
          <label>Até que valor, em R$<input name="limite" inputMode="decimal" placeholder="Sem limite" autoComplete="off" /><small>O que passar rende 100%.</small></label>
          <label>A partir de<input type="date" name="desde" /><small>Em branco, vale desde o começo.</small></label>
          <label>Quanto tem hoje<input name="valor" inputMode="decimal" placeholder="Opcional" autoComplete="off" /></label>
        </div>
      )}
    </Dialogo>
  )
}
