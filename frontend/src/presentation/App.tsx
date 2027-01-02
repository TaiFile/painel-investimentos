import { useEffect, useState } from 'react'
import { useAtualizacoes } from '../application/useMercado.ts'
import { usePainel } from '../application/usePainel.ts'
import { usePreferencias } from '../application/usePreferencias.ts'
import { useRota } from '../application/useRota.ts'
import { useSalvo } from '../application/useSalvo.ts'
import { BotaoMovimentacoes } from './components/BotaoMovimentacoes.tsx'
import { CartaoRentabilidade } from './components/CartaoRentabilidade.tsx'
import { ImportarB3 } from './components/ImportarB3.tsx'
import { NovaOperacao } from './components/NovaOperacao.tsx'
import { StatusAtualizacao } from './components/StatusAtualizacao.tsx'
import { ValoresEscondidos } from './formatters/formato.ts'
import { Moldura, PAGINAS } from './layout/Moldura.tsx'
import { Ativos } from './pages/Ativos.tsx'
import { Comparativo } from './pages/Comparativo.tsx'
import { Configuracoes } from './pages/Configuracoes.tsx'
import { DetalheDoAtivo } from './pages/DetalheDoAtivo.tsx'
import { Ferramentas } from './pages/Ferramentas.tsx'
import { Gastos } from './pages/Gastos.tsx'
import { Movimentacoes } from './pages/Movimentacoes.tsx'
import { Noticias } from './pages/Noticias.tsx'
import { RendaFixa } from './pages/RendaFixa.tsx'
import { VisaoGeral } from './pages/VisaoGeral.tsx'

/** Páginas que não estão no menu. */
const OUTRAS = [{ id: 'comparativo', nome: 'Comparativo' }, { id: 'movimentacoes', nome: 'Movimentações' }, { id: 'configuracoes', nome: 'Configurações' }]

export function App() {
  const { dados, erro, versao, recarregar, diaAnterior, proximoDia, verDia, acoes } = usePainel()
  const pref = usePreferencias()
  const rota = useRota()
  const atualizacoes = useAtualizacoes(versao)
  const [formulario, setFormulario] = useState(false)
  const [nome, setNome] = useSalvo('nome', '', v => typeof v === 'string')
  const atual = [...PAGINAS, ...OUTRAS].find(p => p.id === rota.pagina) ?? PAGINAS[0]
  useEffect(() => { scrollTo(0, 0) }, [rota.pagina, rota.parametro])

  if (!dados) {
    return <main className="abertura">{erro
      ? <div className="vazio" role="alert"><p>{erro}</p><button className="botao" onClick={recarregar}>Tentar de novo</button></div>
      : <p className="suave" role="status">Abrindo a carteira…</p>}</main>
  }
  const { painel, operacoes, proventos } = dados

  // Estas não dependem da carteira nem do dia escolhido.
  const semCarteira = ['noticias', 'ferramentas', 'renda-fixa', 'gastos', 'configuracoes', 'comparativo'].includes(atual.id)
  const conteudo = () => {
    if (atual.id === 'noticias') return <Noticias temCarteira={painel.posicoes.length > 0} />
    if (atual.id === 'ferramentas') return <Ferramentas aberta={rota.parametro} />
    if (atual.id === 'renda-fixa') return <RendaFixa versao={versao} corrigir={acoes.corrigirCofrinho} />
    if (atual.id === 'configuracoes') return <Configuracoes versao={versao} nome={nome} mudarNome={setNome} escolher={acoes.escolherInvestimento} />
    if (atual.id === 'comparativo') return <Comparativo versao={versao} />
    if (atual.id === 'gastos') return <Gastos versao={versao} />
    if (atual.id === 'movimentacoes' && operacoes.length) return <Movimentacoes operacoes={operacoes} proventos={proventos} posicoes={painel.posicoes} acoes={acoes} />
    if (atual.id === 'ativos' && rota.parametro) return <DetalheDoAtivo ticker={rota.parametro} versao={versao} painel={painel} acoes={acoes} />
    const vazia = painel.desligados.length > 0 ? (
      <section className="cartao vazio">
        <h2>Seus ativos da bolsa estão desligados</h2>
        <p className="suave">Para vê-los de novo, ligue-os nas <a href="#/configuracoes">configurações</a>.</p>
        <BotaoMovimentacoes />
      </section>
    ) : (
      <section className="cartao vazio">
        <h2>Sua carteira ainda está vazia</h2>
        <p className="suave">Importe o extrato de Movimentação da B3 (.xlsx) ou registre a primeira compra.</p>
        <ImportarB3 importar={acoes.importarB3} />
        {operacoes.length > 0 && <BotaoMovimentacoes />}
      </section>
    )
    if (atual.id === 'ativos') return <Ativos posicoes={painel.posicoes} versao={versao} vazia={vazia} />
    // Mesmo sem nada na bolsa, a renda fixa tem o que mostrar.
    if (painel.posicoes.length === 0) return <><CartaoRentabilidade versao={versao} />{vazia}</>
    if (!painel.data) return <>
      <p className="aviso">Ainda não há preços gravados. O painel busca sozinho ao ligar e de hora em hora, em dias úteis, das 10h30 às 18h30.</p>
      <BotaoMovimentacoes />
      <Ativos posicoes={painel.posicoes} versao={versao} />
    </>
    return <VisaoGeral painel={painel} proventos={proventos.filter(p => !painel.desligados.includes(p.ticker))} versao={versao} />
  }

  return (
    <ValoresEscondidos.Provider value={pref.escondido}>
      <Moldura pagina={atual.id === 'movimentacoes' ? '' : atual.id === 'comparativo' ? 'ativos' : atual.id} titulo={atual.id === 'ativos' && rota.parametro ? rota.parametro : atual.nome} data={semCarteira ? null : painel.data}
        anterior={diaAnterior ? () => verDia(diaAnterior) : undefined} proximo={proximoDia ? () => verDia(proximoDia) : undefined}
        escondido={pref.escondido} alternarValores={pref.alternarValores} escuro={pref.tema === 'escuro'} alternarTema={pref.alternarTema}
        nome={nome} registrar={() => setFormulario(true)} status={<StatusAtualizacao a={atualizacoes} />}
        rodape={semCarteira ? '' : 'Valores sem taxas nem impostos. Confira os preços na corretora antes de decidir.'}>
        {erro && <p className="aviso" role="alert">{erro}</p>}
        {conteudo()}
      </Moldura>
      {formulario && <NovaOperacao posicoes={painel.posicoes} registrar={acoes.registrarOperacao} aoFechar={() => setFormulario(false)} />}
    </ValoresEscondidos.Provider>
  )
}
