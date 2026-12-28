import { useState } from 'react'
import type { Acoes } from '../../application/usePainel.ts'
import type { Operacao, Provento } from '../../domain/modelos.ts'
import { juntarLancamentos } from '../../domain/regras.ts'
import { Abas } from '../components/Abas.tsx'
import { ImportarB3 } from '../components/ImportarB3.tsx'
import { ListaLancamentos } from '../components/ListaLancamentos.tsx'

type Filtro = 'tudo' | 'compra' | 'venda' | 'provento'

export function Movimentacoes({ operacoes, proventos, acoes }: { operacoes: Operacao[]; proventos: Provento[]; acoes: Acoes }) {
  const [filtro, setFiltro] = useState<Filtro>('tudo')
  const lista = juntarLancamentos(operacoes, proventos)
    .filter(l => filtro === 'tudo' || (l.origem === 'provento' ? filtro === 'provento' : l.item.tipo === filtro))
  return (
    <section className="cartao">
      <div className="controles">
        <Abas<Filtro> rotulo="Mostrar" valor={filtro} aoMudar={setFiltro} opcoes={[{ nome: 'Tudo', valor: 'tudo' }, { nome: 'Compras', valor: 'compra' }, { nome: 'Vendas', valor: 'venda' }, { nome: 'Rendimentos', valor: 'provento' }]} />
        <ImportarB3 importar={acoes.importarB3} />
      </div>
      <ListaLancamentos lancamentos={lista} acoes={acoes} />
    </section>
  )
}
