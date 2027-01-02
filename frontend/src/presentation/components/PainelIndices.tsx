import { useIndices } from '../../application/useMercado.ts'
import { textoOuNada, useSalvo } from '../../application/useSalvo.ts'
import type { Indice, PeriodoIndices } from '../../domain/modelos.ts'
import { dataCheia, dataCurta, decimal, mesAno, mesDe, pct, pontos, precoCurto } from '../formatters/formato.ts'
import { Abas } from './Abas.tsx'
import { Ajuda } from './Ajuda.tsx'
import { GraficoComparacao } from './GraficoComparacao.tsx'
import { Variacao } from './Variacao.tsx'

const PERIODOS: { nome: string; valor: PeriodoIndices }[] = [
  { nome: '1 mês', valor: '1m' }, { nome: '6 meses', valor: '6m' }, { nome: '1 ano', valor: '1a' }, { nome: '5 anos', valor: '5a' }, { nome: '10 anos', valor: '10a' }]
const CORES = 6
const PADRAO: (string | null)[] = ['selic', 'ipca', 'ibovespa', 'bitcoin', null, null]
const valorAtual = (i: Indice) => (i.atual === null ? 'Sem dado' : i.unidade === 'reais' ? precoCurto(i.atual) : i.unidade === 'pontos' ? pontos(i.atual) : `${decimal(i.atual)}%`)

function MiniGrafico({ valores }: { valores: (number | null)[] }) {
  const v = valores.filter(n => n !== null)
  const [min, max] = [Math.min(...v), Math.max(...v)]
  // Sem variação, a linha fica no meio.
  const y = (n: number) => (max === min ? 30 : 58 - ((n - min) / (max - min)) * 56)
  const d = v.map((n, i) => `${i ? 'L' : 'M'}${((i / Math.max(1, v.length - 1)) * 100).toFixed(1)},${y(n).toFixed(1)}`).join('')
  return <svg className="mini" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d={d} /></svg>
}

function CartaoIndice({ i, emPeriodo, ligado, travado, cor, alternar }: { i: Indice; emPeriodo: string; ligado: boolean; travado: boolean; cor: string; alternar: () => void }) {
  const carteira = i.grupo === 'carteira'
  const taxa = i.unidade === 'pct'
  return (
    <li className="cartao-indice" style={ligado ? { '--cor': cor } as React.CSSProperties : undefined}>
      <header>
        <h3>{i.nome}</h3>
        {!carteira && <Ajuda sobre={i.nome}>{i.detalhe}</Ajuda>}
        <button className="comparar" aria-pressed={ligado} disabled={travado} onClick={alternar} aria-label={`Comparar ${i.nome} no gráfico`} title={ligado ? 'Tirar do gráfico' : 'Pôr no gráfico'} />
      </header>
      <p className="valor-indice">{valorAtual(i)}</p>
      <small title={carteira ? i.detalhe : undefined}>{carteira ? i.detalhe : i.medida}</small>
      {i.variacaoPct === null ? <p className="suave">Nada divulgado {emPeriodo}</p>
        : <p>{taxa ? pct(i.variacaoPct, 1) : <Variacao n={i.variacaoPct}>{pct(i.variacaoPct, 1)}</Variacao>} {i.desde ? `desde ${mesAno(i.desde)}` : emPeriodo}</p>}
      <p className="suave">{i.ultimaPct === null ? 'acumulado' : taxa ? `${pct(i.ultimaPct)} em ${mesDe(i.data)}`
        : <><Variacao n={i.ultimaPct}>{pct(i.ultimaPct, 1)}</Variacao> em {dataCurta(i.data)}</>}</p>
      <MiniGrafico valores={i.taxas ?? i.valores} />
      {i.antigo && <small>Sem atualizar desde {dataCheia(i.data)}</small>}
    </li>
  )
}

export function PainelIndices() {
  const [periodo, setPeriodo] = useSalvo<PeriodoIndices>('indices-periodo', '1a', v => PERIODOS.some(p => p.valor === v))
  // Cada escolhido ocupa uma das 6 cores e fica com ela até sair, para a cor não mudar de dono.
  const [vagas, setVagas] = useSalvo('indices-escolhidos', PADRAO, v => Array.isArray(v) && v.length === CORES && v.every(textoOuNada))
  const { dados, erro, carregando, repetir } = useIndices(periodo)

  if (!dados) return <section className="cartao">{erro
    ? <><p className="aviso" role="alert">{erro}</p><div><button className="botao discreto" onClick={repetir}>Tentar de novo</button></div></>
    : <p className="suave" role="status">Buscando os índices. Na primeira vez leva alguns segundos…</p>}</section>

  const { indices, datas, falhas } = dados
  const alternar = (id: string) => setVagas(v => (v.includes(id) ? v.map(x => (x === id ? null : x)) : v.map((x, k) => (k === v.indexOf(null) ? id : x))))
  const cor = (id: string) => `var(--serie-${vagas.indexOf(id) + 1})`
  const escolhidos = vagas.flatMap(id => indices.find(i => i.id === id) ?? [])
  // Quem começou no meio do período partiria de outro ponto e enganaria a comparação.
  const linhas = escolhidos.filter(i => !i.desde && i.variacaoPct !== null)
  const incompletos = escolhidos.filter(i => i.desde || i.variacaoPct === null)
  const cheio = !vagas.includes(null)
  const emPeriodo = `em ${PERIODOS.find(p => p.valor === dados.periodo)!.nome}`

  const cartoes = (grupo: Indice['grupo']) => (
    <ul className="indices">
      {indices.filter(i => i.grupo === grupo).map(i => (
        <CartaoIndice key={i.id} i={i} emPeriodo={emPeriodo} ligado={vagas.includes(i.id)} travado={cheio && !vagas.includes(i.id)} cor={cor(i.id)} alternar={() => alternar(i.id)} />
      ))}
    </ul>
  )

  return (
    <div className="pilha" aria-busy={carregando}>
      {erro && <p className="aviso" role="alert">{erro}</p>}
      <section className="secao">
        <div className="controles"><h2 className="titulo-secao">Mercado</h2><Abas rotulo="Período" valor={periodo} aoMudar={setPeriodo} opcoes={PERIODOS} /></div>
        <section className="cartao">
          <div className="controles">
            <h2>Quanto cada um rendeu {emPeriodo}</h2>
            <p className="suave">{cheio ? `Máximo de ${CORES}. Desmarque um para marcar outro.` : 'Marque o quadradinho dos cartões abaixo para comparar aqui.'}</p>
          </div>
          {linhas.length ? <GraficoComparacao datas={datas} linhas={linhas.map(i => ({ id: i.id, nome: i.nome, cor: cor(i.id), valores: i.valores }))} />
            : <p className="suave">Nenhum índice marcado tem dados para comparar neste período.</p>}
          {incompletos.map(i => <p key={i.id} className="suave">{i.nome} não entra no gráfico: {i.desde
            ? `os dados começam em ${mesAno(i.desde)}. Escolha um período menor.` : 'nada foi divulgado neste período. Escolha um maior.'}</p>)}
        </section>
        {cartoes('mercado')}
      </section>
      {indices.some(i => i.grupo === 'carteira') && <section className="secao"><h2 className="titulo-secao">Seus ativos</h2>{cartoes('carteira')}</section>}
      {falhas.length > 0 && <p className="aviso">Não consegui buscar: {falhas.join(', ')}. Tente de novo em alguns minutos.</p>}
      <p className="fontes">Fontes: Banco Central, Yahoo Finance e Mercado Bitcoin. Rendimento passado não garante o futuro.</p>
    </div>
  )
}
