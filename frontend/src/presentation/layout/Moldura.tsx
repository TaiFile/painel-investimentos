import { Calculator, ChevronLeft, ChevronRight, Eye, EyeOff, Layers, LayoutDashboard, Moon, Newspaper, PiggyBank, Plus, Sun, UserRound, Wallet } from 'lucide-react'
import type { ReactNode } from 'react'
import { dataLonga } from '../formatters/formato.ts'

export const PAGINAS = [
  { id: '', nome: 'Visão geral', curto: 'Início', Icone: LayoutDashboard },
  { id: 'ativos', nome: 'Ativos', curto: 'Ativos', Icone: Layers },
  { id: 'renda-fixa', nome: 'Renda fixa', curto: 'Renda', Icone: PiggyBank },
  { id: 'gastos', nome: 'Gastos', curto: 'Gastos', Icone: Wallet },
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
  status: ReactNode
  rodape: string
  /** Vazio enquanto a pessoa não disser. */
  nome: string
  children: ReactNode
}

function Avatar({ nome }: { nome: string }) {
  const letras = nome.trim().split(/\s+/).filter(Boolean)
  const iniciais = [letras[0], letras.length > 1 ? letras.at(-1) : ''].map(l => l?.[0] ?? '').join('').toUpperCase()
  return <span className="avatar" aria-hidden="true">{iniciais || <UserRound />}</span>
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
        <a className="perfil" href="#/configuracoes" aria-label="Configurações" title="Configurações" aria-current={p.pagina === 'configuracoes' ? 'page' : undefined}>
          <Avatar nome={p.nome} /><span className="nome"><b>{p.nome.trim() || 'Meu perfil'}</b><small>Configurações</small></span>
        </a>
      </nav>
      <div className="conteudo">
        <header className="barra">
          <div>
            <h1>{p.titulo}</h1>
            {p.data && <div className="dia">
              {p.anterior && <button className="icone" onClick={p.anterior} aria-label="Ver o dia gravado anterior"><ChevronLeft /></button>}
              <span>Preços de {dataLonga(p.data)}</span>
              {p.proximo && <button className="icone" onClick={p.proximo} aria-label="Ver o próximo dia gravado"><ChevronRight /></button>}
            </div>}
            {p.status}
          </div>
          <div className="acoes">
            <a className="perfil-no-topo" href="#/configuracoes" aria-label="Abrir configurações"><Avatar nome={p.nome} /></a>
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
