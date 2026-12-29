import { useIndices } from '../../application/useMercado.ts'
import { textoOuNada, useSalvo } from '../../application/useSalvo.ts'
import type { Indice, PeriodoIndices } from '../../domain/modelos.ts'
import { dataCheia, decimal, mesAno, pct, pontos, preco } from '../formatters/formato.ts'
import { Abas } from './Abas.tsx'
import { GraficoComparacao } from './GraficoComparacao.tsx'
import { Variacao } from './Variacao.tsx'

const PERIODOS: { nome: string; valor: PeriodoIndices }[] = [{ nome: '6 meses', valor: '6m' }, { nome: '1 ano', valor: '1a' }, { nome: '5 anos', valor: '5a' }, { nome: '10 anos', valor: '10a' }]
const CORES = 6
const PADRAO: (string | null)[] = ['selic', 'ipca', 'ibovespa', 'bitcoin', null, null]
const valorAtual = (i: Indice) => (i.atual === null ? 'Sem dado' : i.unidade === 'reais' ? preco(i.atual) : i.unidade === 'pontos' ? `${pontos(i.atual)} pontos` : `${decimal(i.atual)}%`)

function MiniGrafico({ valores }: { valores: (number | null)[] }) {
  const v = valores.filter(n => n !== null)
  const [min, max] = [Math.min(...v), Math.max(...v)]
  const d = v.map((n, i) => `${i ? 'L' : 'M'}${((i / Math.max(1, v.length - 1)) * 100).toFixed(1)},${(26 - ((n - min) / (max - min || 1)) * 24).toFixed(1)}`).join('')
  return <svg className="mini" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><path d={d} /></svg>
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
  const linhas = escolhidos.filter(i => !i.desde)
  const incompletos = escolhidos.filter(i => i.desde)
  const cheio = !vagas.includes(null)

  const cartoes = (grupo: Indice['grupo']) => (
    <ul className="indices">
      {indices.filter(i => i.grupo === grupo).map(i => {
        const ligado = vagas.includes(i.id)
        return (
          <li key={i.id}>
            <button aria-pressed={ligado} disabled={!ligado && cheio} onClick={() => alternar(i.id)} style={ligado ? { '--cor': cor(i.id) } as React.CSSProperties : undefined}>
              <span className="nome-indice"><i aria-hidden="true" /><b>{i.nome}</b></span>
              <small title={i.detalhe}>{i.detalhe}</small>
              <span className="valor-indice">{valorAtual(i)}</span>
              <Variacao n={i.variacaoPct}>{pct(i.variacaoPct, 1)}</Variacao>
              <MiniGrafico valores={i.valores} />
              <small>{i.desde ? `Rendimento desde ${mesAno(i.desde)}` : 'Rendimento no período'}. {i.antigo ? 'Sem atualizar desde' : 'Até'} {dataCheia(i.data)}</small>
            </button>
          </li>
        )
      })}
    </ul>
  )

  return (
    <div className="pilha" aria-busy={carregando}>
      {erro && <p className="aviso" role="alert">{erro}</p>}
      <section className="cartao">
        <div className="controles">
          <h2>Quanto cada um rendeu</h2>
          <Abas rotulo="Período" valor={periodo} aoMudar={setPeriodo} opcoes={PERIODOS} />
        </div>
        {linhas.length ? <GraficoComparacao datas={datas} linhas={linhas.map(i => ({ id: i.id, nome: i.nome, cor: cor(i.id), valores: i.valores }))} />
          : <p className="suave">Escolha abaixo o que comparar.</p>}
        {incompletos.map(i => <p key={i.id} className="suave">{i.nome} não entra no gráfico: os dados começam em {mesAno(i.desde!)}. Escolha um período menor.</p>)}
      </section>
      <section className="secao">
        <div className="controles"><h2>Índices</h2><p className="suave">{cheio ? `Máximo de ${CORES}. Desligue um para ligar outro.` : 'Clique para pôr ou tirar do gráfico.'}</p></div>
        {cartoes('mercado')}
      </section>
      {indices.some(i => i.grupo === 'carteira') && <section className="secao"><h2>Seus ativos</h2>{cartoes('carteira')}</section>}
      {falhas.length > 0 && <p className="aviso">Não consegui buscar: {falhas.join(', ')}. Tente de novo em alguns minutos.</p>}
      <p className="fontes">Fontes: Banco Central, Yahoo Finance e Mercado Bitcoin. Rendimento passado não garante o futuro.</p>
    </div>
  )
}
