import { useState } from 'react'
import { useMeuDia, useNoticias } from '../../application/useMercado.ts'
import type { TemaNoticia } from '../../domain/modelos.ts'
import { Abas } from '../components/Abas.tsx'
import { CartaoMeuDia, PontosDeAtencao } from '../components/CartaoMeuDia.tsx'
import { haQuantoTempo } from '../formatters/formato.ts'

type Filtro = 'meus' | TemaNoticia
const VAZIO: Record<Filtro, string> = {
  meus: 'Nenhuma notícia recente cita os seus ativos.', brasil: 'Nenhuma notícia recente sobre este assunto.', bitcoin: 'Nenhuma notícia recente sobre este assunto.',
}

export function Noticias({ temCarteira }: { temCarteira: boolean }) {
  return temCarteira ? <div className="grade-noticias"><ListaDeNoticias temCarteira /><MeuDia /></div> : <ListaDeNoticias temCarteira={false} />
}

function MeuDia() {
  const { dados, erro } = useMeuDia()
  if (erro) return <section className="cartao"><p className="aviso" role="alert">{erro}</p></section>
  if (!dados) return <section className="cartao"><p className="suave" role="status">Buscando os preços dos seus ativos…</p></section>
  return <div className="pilha"><CartaoMeuDia dia={dados} />{dados.data && <PontosDeAtencao pontos={dados.pontos} />}</div>
}

function ListaDeNoticias({ temCarteira }: { temCarteira: boolean }) {
  const [escolhido, setEscolhido] = useState<Filtro | null>(null)
  const { dados, erro, carregando, repetir } = useNoticias()
  const doFiltro = (f: Filtro) => dados?.noticias.filter(n => (f === 'meus' ? n.ativos.length > 0 : n.tema === f)) ?? []
  // Começa pelo que é da pessoa, se houver.
  const filtro = escolhido ?? (temCarteira && doFiltro('meus').length ? 'meus' : 'brasil')
  const lista = doFiltro(filtro)
  return (
    <section className="cartao" aria-busy={carregando}>
      <div className="controles">
        <Abas<Filtro> rotulo="Assunto" valor={filtro} aoMudar={setEscolhido}
          opcoes={[...(temCarteira ? [{ nome: 'Meus ativos', valor: 'meus' as const }] : []), { nome: 'Investimentos no Brasil', valor: 'brasil' }, { nome: 'Bitcoin', valor: 'bitcoin' }]} />
        <button className="botao discreto" onClick={repetir} disabled={carregando}>{carregando ? 'Buscando…' : 'Atualizar'}</button>
      </div>
      {erro && <p className="aviso" role="alert">{erro}</p>}
      {dados && dados.falhas.length > 0 && <p className="aviso">Sem resposta agora de: {dados.falhas.join(', ')}.</p>}
      {!dados && !erro && <p className="suave" role="status">Buscando as notícias…</p>}
      {dados && !lista.length && <p className="suave">{VAZIO[filtro]}</p>}
      <ul className="noticias">
        {lista.map(n => (
          <li key={n.url}>
            <a href={n.url} target="_blank" rel="noopener noreferrer">{n.titulo}</a>
            <small>{n.ativos.map(t => <b key={t} className="etiqueta">{t}</b>)}{n.fonte}, <time dateTime={n.publicadaEm}>{haQuantoTempo(n.publicadaEm)}</time></small>
          </li>
        ))}
      </ul>
      {lista.length > 0 && <p className="fontes">Os títulos vêm dos próprios sites, e a matéria abre neles.</p>}
    </section>
  )
}
