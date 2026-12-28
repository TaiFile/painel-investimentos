import { useState } from 'react'
import type { ResultadoImportacao } from '../../domain/modelos.ts'

export function ImportarB3({ importar }: { importar: (arquivo: File) => Promise<ResultadoImportacao> }) {
  const [r, setR] = useState<ResultadoImportacao | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [lendo, setLendo] = useState(false)

  const escolher = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const campo = e.currentTarget
    const arquivo = campo.files?.[0]
    if (!arquivo) return
    setLendo(true); setErro(null); setR(null)
    try { setR(await importar(arquivo)) } catch (x) { setErro((x as Error).message) }
    campo.value = ''
    setLendo(false)
  }

  return (
    <div className="importar">
      <label className="botao discreto">
        {lendo ? 'Lendo o extrato…' : 'Importar extrato da B3'}
        <input type="file" accept=".xlsx" onChange={escolher} disabled={lendo} />
      </label>
      {erro && <p className="aviso" role="alert">{erro}</p>}
      {r && <div role="status">
        <p>{r.novas} lançamentos novos. {r.jaExistiam} já existiam.</p>
        {r.ignoradas.length > 0 && <details>
          <summary>{r.ignoradas.length} linhas ficaram de fora</summary>
          <p className="suave">Não são compra, venda ou rendimento de bolsa. Confira se falta algo:</p>
          <ul>{r.ignoradas.map((l, i) => <li key={i}>{l}</li>)}</ul>
        </details>}
      </div>}
    </div>
  )
}
