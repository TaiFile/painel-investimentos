import { useDiferencas } from '../../application/useMercado.ts'
import { dataCurta, qtd } from '../formatters/formato.ts'

/** Só aparece quando a quantidade de algum ativo não bate. */
export function AvisoDaCorretora({ versao }: { versao: number }) {
  const diferencas = useDiferencas(versao)
  if (!diferencas?.length) return null
  return (
    <div className="aviso">
      <p>{diferencas.length === 1 ? 'Um ativo não bate' : `${diferencas.length} ativos não batem`} com a corretora:</p>
      <ul>{diferencas.map(d => <li key={d.ticker}><b>{d.ticker}</b>: {qtd(d.naCorretora)} na corretora em {dataCurta(d.em)} e {qtd(d.noPainel)} aqui.</li>)}</ul>
      <p className="suave">Compras e vendas costumam chegar sozinhas em um ou dois dias. Se passar disso, registre a que falta ou exclua a que sobra em <a href="#/movimentacoes">Movimentações</a>.</p>
    </div>
  )
}
