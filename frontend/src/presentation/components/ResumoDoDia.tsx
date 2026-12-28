import type { Resumo } from '../../domain/modelos.ts'
import { Cartao } from './Cartao.tsx'

export function ResumoDoDia({ resumo }: { resumo: Resumo | null }) {
  return (
    <Cartao titulo="O que aconteceu">
      {!resumo ? <p className="suave">Este dia foi gravado sem resumo.</p> : <>
        <dl className="destaques">{resumo.destaques.map(d => <div key={d.titulo}><dt>{d.titulo}</dt><dd>{d.texto}</dd></div>)}</dl>
        {resumo.fiqueDeOlho.length > 0 && <div className="olho"><h3>Fique de olho</h3>{resumo.fiqueDeOlho.map(t => <p key={t}>{t}</p>)}</div>}
        {resumo.fontes.length > 0 && <p className="fontes">Fontes: {resumo.fontes.filter(f => /^https?:\/\//.test(f.url)).map((f, i) => (
          <span key={f.url}>{i > 0 && ', '}<a href={f.url} target="_blank" rel="noreferrer">{f.titulo}</a></span>))}</p>}
      </>}
    </Cartao>
  )
}
