import { useState } from 'react'
import type { Acoes } from '../../application/usePainel.ts'
import type { Lancamento } from '../../domain/regras.ts'
import { dataCheia, preco, qtd, useDinheiro } from '../formatters/formato.ts'
import { Monograma } from './Monograma.tsx'

const descrever = (l: Lancamento) => l.origem === 'provento' ? l.item.tipo
  : `${l.item.tipo === 'compra' ? 'Compra' : 'Venda'} de ${qtd(l.item.quantidade)} a ${preco(l.item.valor / l.item.quantidade)}`

export function ListaLancamentos({ lancamentos, acoes }: { lancamentos: Lancamento[]; acoes: Acoes }) {
  const [erro, setErro] = useState<string | null>(null)
  const { reais } = useDinheiro()
  const excluir = async (l: Lancamento) => {
    if (!confirm(`Excluir “${descrever(l)}” de ${l.item.ticker}, em ${dataCheia(l.data)}? Não dá para desfazer.`)) return
    try {
      await (l.origem === 'operacao' ? acoes.excluirOperacao : acoes.excluirProvento)(l.item.id)
      setErro(null)
    } catch (e) { setErro((e as Error).message) }
  }
  if (lancamentos.length === 0) return <p className="suave">Nada registrado ainda.</p>
  return (
    <>
      {erro && <p className="aviso" role="alert">{erro}</p>}
      <ul className="lista">
        {lancamentos.map(l => (
          <li key={`${l.origem}${l.item.id}`}>
            <Monograma ticker={l.item.ticker} />
            <span><b>{l.item.ticker}</b><small>{descrever(l)}{l.origem === 'operacao' && l.item.daCorretora && ', pela corretora'}</small></span>
            <span className="num">{reais(l.item.valor)}<small>{dataCheia(l.data)}</small></span>
            <button className="excluir" onClick={() => excluir(l)} aria-label={`Excluir ${descrever(l)} de ${l.item.ticker}`}>Excluir</button>
          </li>
        ))}
      </ul>
    </>
  )
}
