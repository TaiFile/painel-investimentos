import { useState } from 'react'
import { useNoticias } from '../../application/useMercado.ts'
import type { TemaNoticia } from '../../domain/modelos.ts'
import { Abas } from '../components/Abas.tsx'
import { haQuantoTempo } from '../formatters/formato.ts'

export function Noticias() {
  const [tema, setTema] = useState<TemaNoticia>('brasil')
  const { dados, erro, carregando, repetir } = useNoticias()
  const lista = dados?.noticias.filter(n => n.tema === tema) ?? []
  return (
    <section className="cartao" aria-busy={carregando}>
      <div className="controles">
        <Abas<TemaNoticia> rotulo="Assunto" valor={tema} aoMudar={setTema} opcoes={[{ nome: 'Investimentos no Brasil', valor: 'brasil' }, { nome: 'Bitcoin', valor: 'bitcoin' }]} />
        <button className="botao discreto" onClick={repetir} disabled={carregando}>{carregando ? 'Buscando…' : 'Atualizar'}</button>
      </div>
      {erro && <p className="aviso" role="alert">{erro}</p>}
      {dados && dados.falhas.length > 0 && <p className="aviso">Sem resposta agora de: {dados.falhas.join(', ')}.</p>}
      {!dados && !erro && <p className="suave" role="status">Buscando as notícias…</p>}
      {dados && !lista.length && <p className="suave">Nenhuma notícia recente sobre este assunto.</p>}
      <ul className="noticias">
        {lista.map(n => (
          <li key={n.url}>
            <a href={n.url} target="_blank" rel="noopener noreferrer">{n.titulo}</a>
            <small>{n.fonte}, <time dateTime={n.publicadaEm}>{haQuantoTempo(n.publicadaEm)}</time></small>
          </li>
        ))}
      </ul>
      {lista.length > 0 && <p className="fontes">Os títulos vêm dos próprios sites, e a matéria abre neles.</p>}
    </section>
  )
}
