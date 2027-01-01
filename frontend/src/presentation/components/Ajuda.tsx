/** O "?" ao lado de um nome. Abre com clique ou teclado e fecha ao sair dele. */
export function Ajuda({ sobre, children }: { sobre: string; children: React.ReactNode }) {
  return (
    <details className="ajuda" name="ajuda" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false }}
      onKeyDown={e => { if (e.key === 'Escape') e.currentTarget.open = false }}>
      <summary aria-label={`O que é ${sobre}?`}>?</summary>
      <p>{children}</p>
    </details>
  )
}
