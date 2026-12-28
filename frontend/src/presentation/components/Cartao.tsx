import type { ReactNode } from 'react'

export function Cartao({ titulo, acao, className = '', children }: { titulo: string; acao?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`cartao ${className}`}>
      <header><h2>{titulo}</h2>{acao}</header>
      {children}
    </section>
  )
}
