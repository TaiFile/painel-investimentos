interface Props<T> { rotulo: string; opcoes: { nome: string; valor: T }[]; valor: T; aoMudar: (v: T) => void }

export function Abas<T extends string | number>({ rotulo, opcoes, valor, aoMudar }: Props<T>) {
  return (
    <div className="abas" role="group" aria-label={rotulo}>
      {opcoes.map(o => <button key={o.nome} aria-pressed={o.valor === valor} onClick={() => aoMudar(o.valor)}>{o.nome}</button>)}
    </div>
  )
}
