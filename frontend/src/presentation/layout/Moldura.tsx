import { ArrowLeftRight, Calculator, ChartPie, ChevronLeft, ChevronRight, Coins, Eye, EyeOff, Layers, LayoutDashboard, Moon, Newspaper, Plus, Sun, Target } from 'lucide-react'
import type { ReactNode } from 'react'
import { dataLonga } from '../formatters/formato.ts'

export const PAGINAS = [
  { id: '', nome: 'Visão geral', curto: 'Início', Icone: LayoutDashboard },
  { id: 'ativos', nome: 'Ativos', curto: 'Ativos', Icone: Layers },
  { id: 'rendimentos', nome: 'Rendimentos', curto: 'Renda', Icone: Coins },
  { id: 'analise', nome: 'Análise', curto: 'Análise', Icone: ChartPie },
  { id: 'metas', nome: 'Metas', curto: 'Metas', Icone: Target },
  { id: 'movimentacoes', nome: 'Movimentações', curto: 'Extrato', Icone: ArrowLeftRight },
  { id: 'noticias', nome: 'Notícias', curto: 'Notícias', Icone: Newspaper },
  { id: 'ferramentas', nome: 'Ferramentas', curto: 'Cálculos', Icone: Calculator },
]

interface Props {
  pagina: string
  titulo: string
  data: string | null
  anterior?: () => void
  proximo?: () => void
  escondido: boolean
  alternarValores: () => void
  escuro: boolean
  alternarTema: () => void
  registrar: () => void
  rodape: string
  children: ReactNode
}

export function Moldura(p: Props) {
  const valores = p.escondido ? 'Mostrar valores' : 'Esconder valores'
  const tema = p.escuro ? 'Usar tema claro' : 'Usar tema escuro'
  return (
    <div className="moldura">
      <nav className="menu" aria-label="Páginas">
        <p className="marca">Minha carteira</p>
        {PAGINAS.map(({ id, nome, curto, Icone }) => (
          <a key={id} href={`#/${id}`} aria-label={nome} title={nome} aria-current={p.pagina === id ? 'page' : undefined}>
            <Icone aria-hidden="true" /><span className="nome">{nome}</span><span className="curto">{curto}</span>
          </a>
        ))}
      </nav>
      <div className="conteudo">
        <header className="barra">
          <div>
            <h1>{p.titulo}</h1>
            {p.data && <div className="dia">
              {p.anterior && <button className="icone" onClick={p.anterior} aria-label="Ver o dia gravado anterior"><ChevronLeft /></button>}
              <span>Fechamento de {dataLonga(p.data)}</span>
              {p.proximo && <button className="icone" onClick={p.proximo} aria-label="Ver o próximo dia gravado"><ChevronRight /></button>}
            </div>}
          </div>
          <div className="acoes">
            <button className="icone" onClick={p.alternarValores} aria-label={valores} title={valores}>{p.escondido ? <EyeOff /> : <Eye />}</button>
            <button className="icone" onClick={p.alternarTema} aria-label={tema} title={tema}>{p.escuro ? <Sun /> : <Moon />}</button>
            <button className="botao" onClick={p.registrar} aria-label="Registrar operação"><Plus aria-hidden="true" /><span>Registrar operação</span></button>
          </div>
        </header>
        <main>{p.children}</main>
        <footer>{p.rodape} Este painel só informa, não recomenda.</footer>
      </div>
    </div>
  )
}
