import { Scale } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useGanhos, useRendaFixa } from '../../application/useMercado.ts'
import { useSalvo } from '../../application/useSalvo.ts'
import type { Classe, Posicao } from '../../domain/modelos.ts'
import { type AtivoDetalhado, detalharAplicacao, detalharPosicao, filtrarAplicacoes, filtrarPosicoes, ordenarAtivos, type OrdemDosAtivos } from '../../domain/regras.ts'
import { Abas } from '../components/Abas.tsx'
import { AvisoDaCorretora } from '../components/AvisoDaCorretora.tsx'
import { BarrasDivergentes } from '../components/BarrasDivergentes.tsx'
import { Cartao } from '../components/Cartao.tsx'
import { CartaoDivisao } from '../components/CartaoDivisao.tsx'
import { CartaoDoAtivo } from '../components/CartaoDoAtivo.tsx'
import { CartaoEvolucao } from '../components/CartaoEvolucao.tsx'
import { CartaoGanhos } from '../components/CartaoGanhos.tsx'
import { TabelaPosicoes } from '../components/TabelaPosicoes.tsx'
import { NOME_CLASSE, useDinheiro } from '../formatters/formato.ts'

type Quando = keyof AtivoDetalhado['ganhos']
type Visao = 'cartoes' | 'lista'
const ORDENS: { nome: string; valor: OrdemDosAtivos }[] = [
  { nome: 'Maior valor', valor: 'valor' }, { nome: 'Rendeu mais no dia', valor: 'dia' }, { nome: 'Rendeu mais no mês', valor: 'mes' },
  { nome: 'Rendeu mais no ano', valor: 'ano' }, { nome: 'Maior resultado', valor: 'total' }, { nome: 'Nome', valor: 'nome' },
]

type Filtro = Classe | 'todos' | 'renda-fixa'

/** A bolsa e a renda fixa juntas. `vazia`: o que mostrar sem nenhum investimento. */
export function Ativos({ posicoes, versao, vazia = null }: { posicoes: Posicao[]; versao: number; vazia?: ReactNode }) {
  const { comSinal } = useDinheiro()
  const [busca, setBusca] = useState('')
  const [classe, setClasse] = useState<Filtro>('todos')
  const rendaFixa = useRendaFixa(versao)
  const aplicacoes = rendaFixa.dados?.aplicacoes ?? []
  const achados = classe === 'renda-fixa' ? [] : filtrarPosicoes(posicoes, busca, classe === 'todos' ? null : classe)
  const achadas = classe === 'renda-fixa' || classe === 'todos' ? filtrarAplicacoes(aplicacoes, busca) : []
  const classes = (Object.keys(NOME_CLASSE) as Classe[]).filter(c => posicoes.some(p => p.classe === c))
  const ganhos = useGanhos(versao)
  const [quando, setQuando] = useState<Quando>('total')
  const [ordem, setOrdem] = useState<OrdemDosAtivos>('valor')
  const [visao, setVisao] = useSalvo<Visao>('ver-ativos', 'cartoes', v => v === 'cartoes' || v === 'lista')
  const porAtivo = ganhos.dados?.ganhos?.porAtivo
  const detalhados = [...achados.map(p => detalharPosicao(p, porAtivo?.find(g => g.ticker === p.ticker), ganhos.dados?.ganhos?.dia)), ...achadas.map(detalharAplicacao)]
  const barras = detalhados.flatMap(a => {
    const g = a.ganhos[quando]
    return g && g.pct !== null ? [{ nome: a.nome, pct: g.pct, link: a.link, detalhe: comSinal(g.valor) }] : []
  }).sort((a, b) => b.pct - a.pct)
  const total = posicoes.reduce((s, p) => s + (p.valor ?? 0), 0) + aplicacoes.reduce((s, a) => s + a.valor, 0)
  if (posicoes.length === 0 && aplicacoes.length === 0) return rendaFixa.carregando ? <p className="suave" role="status">Abrindo os ativos…</p> : vazia
  return <>
    {rendaFixa.erro && <p className="aviso" role="alert">Sem a renda fixa agora: {rendaFixa.erro}</p>}
    <AvisoDaCorretora versao={versao} />
    <a className="botao discreto" href="#/comparativo"><Scale aria-hidden="true" />Comparativo</a>
    <CartaoGanhos consulta={ganhos} rendaFixa={aplicacoes.length ? rendaFixa.dados! : undefined} />
    {posicoes.length > 0 && <CartaoEvolucao versao={versao} titulo={aplicacoes.length ? 'Evolução da bolsa' : undefined} />}
    <section className="secao">
      <div className="controles">
        <h2 className="titulo-secao">Meus ativos ({detalhados.length})</h2>
        <Abas<Visao> rotulo="Ver como" valor={visao} aoMudar={setVisao} opcoes={[{ nome: 'Cartões', valor: 'cartoes' }, { nome: 'Lista', valor: 'lista' }]} />
      </div>
      <div className="controles">
        <Abas<Filtro> rotulo="Tipo de ativo" valor={classe} aoMudar={setClasse}
          opcoes={[{ nome: 'Todos', valor: 'todos' }, ...classes.map(c => ({ nome: NOME_CLASSE[c], valor: c })), ...(aplicacoes.length ? [{ nome: 'Renda fixa', valor: 'renda-fixa' as const }] : [])]} />
        <div className="buscar-e-ordenar">
          <input type="search" aria-label="Buscar ativo" placeholder="Buscar por código ou nome" value={busca} onChange={e => setBusca(e.target.value)} />
          {visao === 'cartoes' && <select aria-label="Ordenar por" value={ordem} onChange={e => setOrdem(e.target.value as OrdemDosAtivos)}>{ORDENS.map(o => <option key={o.valor} value={o.valor}>{o.nome}</option>)}</select>}
        </div>
      </div>
      {detalhados.length === 0 ? <p className="suave">Nenhum ativo da carteira combina com essa busca.</p>
        : visao === 'lista' ? <div className="cartao"><TabelaPosicoes posicoes={achados} aplicacoes={achadas} /></div>
        : <ul className="cartoes-ativos">{ordenarAtivos(detalhados, ordem).map(a => <CartaoDoAtivo key={a.id} a={a} total={total} />)}</ul>}
    </section>
    <div className="grade-geral">
      <div>
        {barras.length > 1 && (
          <Cartao titulo="Quanto cada um rendeu" acao={(porAtivo || achadas.length > 0) && <Abas<Quando> rotulo="Rendimento de cada ativo" valor={quando} aoMudar={setQuando}
            opcoes={[{ nome: 'No dia', valor: 'dia' }, { nome: 'No mês', valor: 'mes' }, { nome: 'No ano', valor: 'ano' }, { nome: 'Ao todo', valor: 'total' }]} />}>
            <BarrasDivergentes itens={barras} />
          </Cartao>
        )}
      </div>
      <div><CartaoDivisao posicoes={posicoes} aplicacoes={aplicacoes} total={total} /></div>
    </div>
  </>
}
