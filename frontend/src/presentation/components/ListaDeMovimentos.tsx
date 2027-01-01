import { useState } from 'react'
import type { Movimento, TipoMovimento } from '../../domain/modelos.ts'
import { procurarMovimentos } from '../../domain/regras.ts'
import { dataCurta, useDinheiro } from '../formatters/formato.ts'
import { Abas } from './Abas.tsx'
import { Cartao } from './Cartao.tsx'

const POR_VEZ = 30
type Filtro = TipoMovimento | 'tudo'
interface Props { movimentos: Movimento[]; opcoes: string[]; categoria: string; limparCategoria: () => void; trocar: (id: string, categoria: string) => Promise<unknown> }

export function ListaDeMovimentos({ movimentos, opcoes, categoria, limparCategoria, trocar }: Props) {
  const { reais, comSinal } = useDinheiro()
  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState<Filtro>('tudo')
  const [ate, setAte] = useState(POR_VEZ)
  const [erro, setErro] = useState<string | null>(null)
  const lista = procurarMovimentos(movimentos, busca, tipo, categoria)
  const mudar = (id: string, nova: string) => trocar(id, nova).then(() => setErro(null), (e: Error) => setErro(e.message))
  return (
    <Cartao titulo="Lançamentos do mês" acao={categoria ? <button className="botao discreto" onClick={limparCategoria}>Tirar filtro: {categoria}</button> : undefined}>
      <div className="controles">
        <Abas<Filtro> rotulo="Mostrar" valor={tipo} aoMudar={setTipo} opcoes={[{ nome: 'Tudo', valor: 'tudo' }, { nome: 'Gastos', valor: 'gasto' }, { nome: 'Entradas', valor: 'entrada' }, { nome: 'Guardado', valor: 'guardado' }]} />
        <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar" aria-label="Buscar lançamento" />
      </div>
      {erro && <p className="aviso" role="alert">{erro}</p>}
      {lista.length === 0 ? <p className="suave">Nada encontrado.</p> : (
        <ul className="lancamentos">
          {lista.slice(0, ate).map(m => (
            <li key={m.id}>
              <time dateTime={m.data}>{dataCurta(m.data)}</time>
              <span>{m.descricao}{m.cartao && <small>no cartão</small>}</span>
              {m.tipo === 'gasto'
                ? <select value={m.categoria!} onChange={e => mudar(m.id, e.target.value)} aria-label={`Categoria de ${m.descricao}`}>{opcoes.map(o => <option key={o}>{o}</option>)}</select>
                : <span className="suave">{m.tipo === 'entrada' ? m.valor < 0 ? 'Saiu para outro banco' : 'Entrou' : m.valor < 0 ? 'Tirou do guardado' : 'Guardou'}</span>}
              <b className={m.tipo === 'entrada' && m.valor > 0 ? 'alta' : ''}>{m.tipo === 'gasto' ? reais(m.valor) : m.tipo === 'entrada' ? comSinal(m.valor) : reais(Math.abs(m.valor))}</b>
            </li>
          ))}
        </ul>
      )}
      {lista.length > ate && <button className="botao discreto" onClick={() => setAte(ate + POR_VEZ)}>Mostrar mais</button>}
      <p className="fontes">Ao trocar a categoria, as outras compras do mesmo lugar mudam junto, inclusive as próximas.</p>
    </Cartao>
  )
}
