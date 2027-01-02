import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useGastos } from '../../application/useGastos.ts'
import type { CartaoDeCredito, ContaFixa, Gastos as Dados, ResumoDoMes } from '../../domain/modelos.ts'
import { hojeEmSaoPaulo, mediaQueSobra } from '../../domain/regras.ts'
import { Ajuda } from '../components/Ajuda.tsx'
import { Cartao } from '../components/Cartao.tsx'
import { CategoriasDeGasto } from '../components/CategoriasDeGasto.tsx'
import { ColunasDosMeses } from '../components/ColunasDosMeses.tsx'
import { GraficoLinha } from '../components/GraficoLinha.tsx'
import { ListaDeMovimentos } from '../components/ListaDeMovimentos.tsx'
import { Rosca } from '../components/Rosca.tsx'
import { dataCurta, mesDe, mesLongo, parte, reaisInteiros, useDinheiro } from '../formatters/formato.ts'

/** Entradas, gastos e o que foi guardado, a partir do extrato da conta e do cartão. */
export function Gastos({ versao }: { versao: number }) {
  const [mes, setMes] = useState('')
  const [categoria, setCategoria] = useState('')
  const { dados: r, erro, escolherCategoria, limitar } = useGastos(mes, versao)
  if (erro && !r) return <p className="aviso" role="alert">{erro}</p>
  if (!r) return <p className="suave" role="status">Abrindo os gastos…</p>
  if (!r.mes) return (
    <section className="cartao vazio">
      <h2>{r.ligado ? 'Nada para mostrar ainda' : 'Conecte seu banco'}</h2>
      <p className="suave">{r.ligado ? 'O extrato ainda não foi lido. Veja o “?” no topo da página.'
        : 'Para ver para onde vai o seu dinheiro, coloque as chaves da Pluggy no arquivo .env. O passo a passo está no README.'}</p>
    </section>
  )
  const abrir = (m: string) => { setMes(m); setCategoria('') }
  const ehAtual = r.mes.mes === hojeEmSaoPaulo().slice(0, 7)
  const posicao = r.meses.findIndex(m => m.mes === r.mes!.mes)
  const anterior = mesAnterior(r.mes.mes)
  return <>
    {erro && <p className="aviso" role="alert">{erro}</p>}
    <Resumo r={r} mes={r.mes} abrir={abrir} antes={r.meses[posicao - 1]?.mes} depois={r.meses[posicao + 1]?.mes} />
    <div className="grade-respostas">
      <div className="pilha">
        <Pizza r={r} mes={r.mes} />
        <Ritmo r={r} anterior={anterior} />
      </div>
      <div className="pilha">
        <CategoriasDeGasto categorias={r.categorias} total={r.mes.gastou} comparado={ehAtual && r.ritmo.atual.length < r.ritmo.anterior.length ? `${anterior} até o dia ${r.ritmo.atual.length}` : anterior} escolhida={categoria} escolher={setCategoria} limitar={limitar} />
        {r.cartoes.map(c => <Fatura key={c.instituicao} c={c} />)}
        {r.fixas.length > 0 && <Fixas fixas={r.fixas} />}
      </div>
    </div>
    <ListaDeMovimentos key={r.mes.mes} movimentos={r.movimentos} opcoes={r.opcoes} categoria={categoria} limparCategoria={() => setCategoria('')} trocar={escolherCategoria} />
  </>
}

function mesAnterior(mes: string) {
  const [ano, m] = mes.split('-').map(Number)
  return mesDe(`${m === 1 ? ano - 1 : ano}-${String(m === 1 ? 12 : m - 1).padStart(2, '0')}-01`)
}

function Resumo({ r, mes, abrir, antes, depois }: { r: Dados; mes: ResumoDoMes; abrir: (m: string) => void; antes?: string; depois?: string }) {
  const { reais } = useDinheiro()
  const media = mediaQueSobra(r.meses)
  return (
    <section className="cartao">
      <div className="controles">
        <div className="dia mes-aberto">
          <button className="icone" disabled={!antes} onClick={() => abrir(antes!)} aria-label="Ver o mês anterior"><ChevronLeft /></button>
          <h2>{mesLongo(mes.mes)}</h2>
          <button className="icone" disabled={!depois} onClick={() => abrir(depois!)} aria-label="Ver o próximo mês"><ChevronRight /></button>
        </div>
        <div className="com-ajuda"><span className="suave">{r.instituicoes.join(' e ')}</span>
          <Ajuda sobre="cada número">Entrou: tudo o que chegou na conta, menos o que você mandou para outros bancos seus. Gastou: compras na conta e no cartão, na data da compra. Pagar a fatura não conta de novo. Guardou: o que foi para cofrinhos e para a corretora, menos o que voltou.</Ajuda>
        </div>
      </div>
      <dl className="resumo-ganhos">
        <div><dt>Entrou</dt><dd>{reais(mes.entrou)}</dd></div>
        <div><dt>Gastou</dt><dd>{reais(mes.gastou)}</dd></div>
        <div><dt>{mes.sobrou < 0 ? 'Faltou' : 'Sobrou'}</dt><dd className={mes.sobrou < 0 ? 'queda' : 'alta'}>{reais(Math.abs(mes.sobrou))}</dd>
          {mes.entrou > 0 && mes.sobrou >= 0 && <small>{parte((mes.sobrou / mes.entrou) * 100)} do que entrou</small>}</div>
        <div><dt>Guardou</dt><dd>{reais(mes.guardou)}</dd></div>
      </dl>
      {mes.sobrou < 0 && <p className="suave">Você gastou mais do que entrou neste mês. A diferença saiu do dinheiro que já tinha.</p>}
      <ColunasDosMeses meses={r.meses} atual={mes.mes} abrir={abrir} />
      {media && <p className="fontes">{media.valor < 0 ? 'Faltam' : 'Sobram'} em média <b>{reais(Math.abs(media.valor))}</b> por mês{media.meses > 1 && `, nos ${media.meses} meses completos`}.</p>}
    </section>
  )
}

function Pizza({ r, mes }: { r: Dados; mes: ResumoDoMes }) {
  const { escondido } = useDinheiro()
  // Uma categoria só com devoluções fica negativa e não cabe em uma pizza.
  const fatias = r.categorias.filter(c => c.valor > 0).map(c => ({ nome: c.categoria, valor: c.valor }))
  if (fatias.length === 0) return null
  return (
    <Cartao titulo={`Gastos de ${mesDe(`${mes.mes}-01`)}`}>
      <Rosca fatias={fatias} descricao="Gastos por categoria" centro={() => <><b>{escondido ? 'R$ ••••' : reaisInteiros(mes.gastou)}</b>no mês</>} />
    </Cartao>
  )
}

function Ritmo({ r, anterior }: { r: Dados; anterior: string }) {
  const { reais, escondido } = useDinheiro()
  const { atual, anterior: antes } = r.ritmo
  const nome = mesDe(`${r.mes!.mes}-01`)
  return (
    <Cartao titulo="Ritmo dos gastos">
      <GraficoLinha datas={Array.from({ length: 31 }, (_, i) => `2026-01-${String(i + 1).padStart(2, '0')}`)} altura={210} passo="os dias" rotulo={i => `dia ${i + 1}`}
        series={[{ nome, valores: atual, tom: 'principal' }, ...(antes.length ? [{ nome: anterior, valores: antes, tom: 'apoio' as const }] : [])]}
        eixo={n => (escondido ? '••' : reaisInteiros(n))} descricao={`Gasto somado dia a dia em ${nome}${antes.length ? ` e em ${anterior}` : ''}.`}
        ler={i => <>Até o dia {i + 1}: {i < atual.length && <b>{reais(atual[i])}</b>}{i < atual.length && antes.length > 0 && ', contra '}{antes.length > 0 && <>{reais(antes[Math.min(i, antes.length - 1)])} em {anterior}</>}</>} />
    </Cartao>
  )
}

function Fatura({ c }: { c: CartaoDeCredito }) {
  const { reais } = useDinheiro()
  const usado = c.limite ? Math.min(100, (c.usado / c.limite) * 100) : null
  return (
    <Cartao titulo={`Cartão ${c.instituicao}`} acao={c.vencimento && c.vencimento >= hojeEmSaoPaulo() ? <span className="suave">vence em {dataCurta(c.vencimento)}</span> : undefined}>
      <p><b>{reais(c.usado)}</b> <span className="suave">{c.limite ? `usados do limite de ${reais(c.limite)}` : 'usados'}</span></p>
      {usado !== null && <div className="barra-gasto" role="img" aria-label={`${parte(usado)} do limite usado`}><i style={{ width: `${usado}%` }} /></div>}
    </Cartao>
  )
}

function Fixas({ fixas }: { fixas: ContaFixa[] }) {
  const { reais } = useDinheiro()
  return (
    <Cartao titulo="Contas que se repetem" acao={<span className="suave">{reais(fixas.reduce((s, f) => s + f.valor, 0))} por mês</span>}>
      <ul className="aplicacoes">{fixas.map(f => (
        <li key={f.descricao}><div><b>{f.descricao}</b><small>{f.categoria}, por volta do dia {f.dia}</small></div><b>{reais(f.valor)}</b></li>
      ))}</ul>
    </Cartao>
  )
}
