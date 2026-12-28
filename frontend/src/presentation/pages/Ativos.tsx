import { useState } from 'react'
import type { Classe, Posicao } from '../../domain/modelos.ts'
import { filtrarPosicoes } from '../../domain/regras.ts'
import { Abas } from '../components/Abas.tsx'
import { TabelaPosicoes } from '../components/TabelaPosicoes.tsx'
import { NOME_CLASSE } from '../formatters/formato.ts'

export function Ativos({ posicoes }: { posicoes: Posicao[] }) {
  const [busca, setBusca] = useState('')
  const [classe, setClasse] = useState<Classe | 'todos'>('todos')
  const achados = filtrarPosicoes(posicoes, busca, classe === 'todos' ? null : classe)
  const classes = (Object.keys(NOME_CLASSE) as Classe[]).filter(c => posicoes.some(p => p.classe === c))
  return (
    <section className="cartao">
      <div className="controles">
        <input type="search" aria-label="Buscar ativo" placeholder="Buscar por código ou nome" value={busca} onChange={e => setBusca(e.target.value)} />
        <Abas<Classe | 'todos'> rotulo="Tipo de ativo" valor={classe} aoMudar={setClasse}
          opcoes={[{ nome: 'Todos', valor: 'todos' }, ...classes.map(c => ({ nome: NOME_CLASSE[c], valor: c }))]} />
      </div>
      {achados.length ? <TabelaPosicoes posicoes={achados} /> : <p className="suave">Nenhum ativo da carteira combina com essa busca.</p>}
    </section>
  )
}
