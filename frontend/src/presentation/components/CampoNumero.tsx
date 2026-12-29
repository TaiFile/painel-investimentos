interface Props { rotulo: string; valor: string; aoMudar: (v: string) => void; sufixo?: string }

/** Aceita número como se escreve no Brasil. Quem usa converte com lerNumero. */
export function CampoNumero({ rotulo, valor, aoMudar, sufixo }: Props) {
  return (
    <label>{rotulo}
      <span className="com-sufixo">
        <input inputMode="decimal" value={valor} onChange={e => aoMudar(e.target.value)} />
        {sufixo && <span aria-hidden="true">{sufixo}</span>}
      </span>
    </label>
  )
}
