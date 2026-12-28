import { useState } from 'react'
import type { Acoes } from '../../application/usePainel.ts'
import type { Meta } from '../../domain/modelos.ts'
import { NovaMeta } from '../components/NovaMeta.tsx'
import { dataCheia, useDinheiro } from '../formatters/formato.ts'

export function Metas({ metas, valor, acoes }: { metas: Meta[]; valor: number; acoes: Acoes }) {
  const [nova, setNova] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const { reais } = useDinheiro()
  const excluir = async (m: Meta) => {
    if (!confirm(`Excluir a meta “${m.nome}”?`)) return
    try { await acoes.excluirMeta(m.id); setErro(null) } catch (e) { setErro((e as Error).message) }
  }
  return (
    <div className="pilha">
      {erro && <p className="aviso" role="alert">{erro}</p>}
      {metas.length === 0 ? (
        <section className="cartao vazio">
          <h2>Quanto você quer ter na bolsa?</h2>
          <p className="suave">Crie uma meta e acompanhe quanto falta a cada fechamento.</p>
          <button className="botao" onClick={() => setNova(true)}>Criar meta</button>
        </section>
      ) : <>
        <div className="grade-metas">
          {metas.map(m => {
            // Arredonda para baixo: 99,6% ainda não é 100%.
            const p = Math.min(100, Math.floor((valor / m.valorAlvo) * 100))
            return (
              <section key={m.id} className="cartao">
                <header><h2>{m.nome}</h2><button className="excluir" onClick={() => excluir(m)} aria-label={`Excluir a meta ${m.nome}`}>Excluir</button></header>
                <p className="total">{p}%</p>
                <div className="progresso" role="progressbar" aria-label={m.nome} aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${p}%` }} /></div>
                <p>{reais(valor)} de {reais(m.valorAlvo)}</p>
                <p className="suave">{valor >= m.valorAlvo ? 'Meta alcançada.' : `Faltam ${reais(m.valorAlvo - valor)}.`}{m.prazo && ` Prazo: ${dataCheia(m.prazo)}.`}</p>
              </section>
            )
          })}
        </div>
        <div><button className="botao discreto" onClick={() => setNova(true)}>Criar outra meta</button></div>
      </>}
      {nova && <NovaMeta registrar={acoes.criarMeta} aoFechar={() => setNova(false)} />}
    </div>
  )
}
