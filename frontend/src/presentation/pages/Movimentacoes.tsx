import { useState } from 'react'
import type { Acoes } from '../../application/usePainel.ts'
import type { Operacao, Posicao, Provento } from '../../domain/modelos.ts'
import { juntarLancamentos } from '../../domain/regras.ts'
import { Abas } from '../components/Abas.tsx'
import { ImportarB3 } from '../components/ImportarB3.tsx'
import { ListaLancamentos } from '../components/ListaLancamentos.tsx'
import { NovoRendimento } from '../components/NovoRendimento.tsx'

type Filtro = 'tudo' | 'compra' | 'venda' | 'provento'

interface Props { operacoes: Operacao[]; proventos: Provento[]; posicoes: Posicao[]; acoes: Acoes }

export function Movimentacoes({ operacoes, proventos, posicoes, acoes }: Props) {
  const [filtro, setFiltro] = useState<Filtro>('tudo')
  const [novoRendimento, setNovoRendimento] = useState(false)
  const lista = juntarLancamentos(operacoes, proventos)
    .filter(l => filtro === 'tudo' || (l.origem === 'provento' ? filtro === 'provento' : l.item.tipo === filtro))
  return <>
    <a className="voltar" href="#/">Voltar à visão geral</a>
    <section className="cartao">
      <div className="controles">
        <Abas<Filtro> rotulo="Mostrar" valor={filtro} aoMudar={setFiltro} opcoes={[{ nome: 'Tudo', valor: 'tudo' }, { nome: 'Compras', valor: 'compra' }, { nome: 'Vendas', valor: 'venda' }, { nome: 'Rendimentos', valor: 'provento' }]} />
        <button className="botao discreto" onClick={() => setNovoRendimento(true)} disabled={posicoes.length === 0}>Registrar rendimento</button>
        <ImportarB3 importar={acoes.importarB3} />
      </div>
      <ListaLancamentos lancamentos={lista} acoes={acoes} />
      {novoRendimento && <NovoRendimento tickers={posicoes.map(p => p.ticker).sort()} registrar={acoes.registrarProvento} aoFechar={() => setNovoRendimento(false)} />}
    </section>
  </>
}
