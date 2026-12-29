import { useEffect, useState } from 'react'
import { usePainel } from '../application/usePainel.ts'
import { usePreferencias } from '../application/usePreferencias.ts'
import { useRota } from '../application/useRota.ts'
import { ImportarB3 } from './components/ImportarB3.tsx'
import { NovaOperacao } from './components/NovaOperacao.tsx'
import { ValoresEscondidos } from './formatters/formato.ts'
import { Moldura, PAGINAS } from './layout/Moldura.tsx'
import { Analise } from './pages/Analise.tsx'
import { Ativos } from './pages/Ativos.tsx'
import { DetalheDoAtivo } from './pages/DetalheDoAtivo.tsx'
import { Ferramentas } from './pages/Ferramentas.tsx'
import { Metas } from './pages/Metas.tsx'
import { Movimentacoes } from './pages/Movimentacoes.tsx'
import { Noticias } from './pages/Noticias.tsx'
import { Rendimentos } from './pages/Rendimentos.tsx'
import { VisaoGeral } from './pages/VisaoGeral.tsx'

export function App() {
  const { dados, erro, versao, recarregar, diaAnterior, proximoDia, verDia, acoes } = usePainel()
  const pref = usePreferencias()
  const rota = useRota()
  const [formulario, setFormulario] = useState(false)
  const atual = PAGINAS.find(p => p.id === rota.pagina) ?? PAGINAS[0]
  useEffect(() => { scrollTo(0, 0) }, [rota.pagina, rota.parametro])

  if (!dados) {
    return <main className="abertura">{erro
      ? <div className="vazio" role="alert"><p>{erro}</p><button className="botao" onClick={recarregar}>Tentar de novo</button></div>
      : <p className="suave" role="status">Abrindo a carteira…</p>}</main>
  }
  const { painel, operacoes, proventos, metas } = dados

  // Estas não dependem da carteira nem do dia escolhido.
  const semCarteira = atual.id === 'noticias' || atual.id === 'ferramentas'
  const conteudo = () => {
    if (atual.id === 'noticias') return <Noticias />
    if (atual.id === 'ferramentas') return <Ferramentas aberta={rota.parametro} />
    if (atual.id === 'metas') return <Metas metas={metas} valor={painel.valor} acoes={acoes} />
    if (atual.id === 'movimentacoes' && operacoes.length) return <Movimentacoes operacoes={operacoes} proventos={proventos} acoes={acoes} />
    if (atual.id === 'rendimentos' && operacoes.length) return <Rendimentos proventos={proventos} posicoes={painel.posicoes} acoes={acoes} />
    if (atual.id === 'ativos' && rota.parametro) return <DetalheDoAtivo ticker={rota.parametro} versao={versao} painel={painel} acoes={acoes} />
    if (painel.posicoes.length === 0) {
      return (
        <section className="cartao vazio">
          <h2>Sua carteira ainda está vazia</h2>
          <p className="suave">Importe o extrato de Movimentação da B3 (.xlsx) ou registre a primeira compra.</p>
          <ImportarB3 importar={acoes.importarB3} />
        </section>
      )
    }
    if (atual.id === 'ativos') return <Ativos posicoes={painel.posicoes} />
    if (atual.id === 'analise') return <Analise painel={painel} />
    if (!painel.data) return <>
      <p className="aviso">Ainda não há preços gravados. Peça ao Claude: “registre o fechamento de hoje no meu painel”.</p>
      <Ativos posicoes={painel.posicoes} />
    </>
    return <VisaoGeral painel={painel} />
  }

  return (
    <ValoresEscondidos.Provider value={pref.escondido}>
      <Moldura pagina={atual.id} titulo={atual.id === 'ativos' && rota.parametro ? rota.parametro : atual.nome} data={semCarteira ? null : painel.data}
        anterior={diaAnterior ? () => verDia(diaAnterior) : undefined} proximo={proximoDia ? () => verDia(proximoDia) : undefined}
        escondido={pref.escondido} alternarValores={pref.alternarValores} escuro={pref.tema === 'escuro'} alternarTema={pref.alternarTema}
        registrar={() => setFormulario(true)}
        rodape={semCarteira ? '' : 'Valores sem taxas nem impostos. Confira os preços na corretora antes de decidir.'}>
        {erro && <p className="aviso" role="alert">{erro}</p>}
        {conteudo()}
      </Moldura>
      {formulario && <NovaOperacao posicoes={painel.posicoes} registrar={acoes.registrarOperacao} aoFechar={() => setFormulario(false)} />}
    </ValoresEscondidos.Provider>
  )
}
