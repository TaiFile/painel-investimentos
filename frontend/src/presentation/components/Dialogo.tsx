import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'

interface Props {
  titulo: string
  ajuda?: string
  enviar: (f: FormData) => Promise<unknown>
  aoFechar: () => void
  /** Recebe o último erro, para o formulário poder reagir a ele. */
  children: (erro: string | null) => ReactNode
}

export function Dialogo({ titulo, ajuda, enviar, aoFechar, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  useEffect(() => { ref.current?.showModal() }, [])

  const aoEnviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setEnviando(true)
    try {
      await enviar(new FormData(e.currentTarget))
      ref.current?.close()
    } catch (x) {
      setErro((x as Error).message)
      setEnviando(false)
    }
  }
  return (
    <dialog ref={ref} onClose={aoFechar} aria-labelledby={id}>
      <form onSubmit={aoEnviar}>
        <div><h2 id={id}>{titulo}</h2>{ajuda && <p className="suave">{ajuda}</p>}</div>
        {children(erro)}
        {erro && <p className="aviso" role="alert">{erro}</p>}
        <div className="acoes">
          <button type="button" className="botao discreto" onClick={() => ref.current?.close()}>Cancelar</button>
          <button className="botao" disabled={enviando}>{titulo}</button>
        </div>
      </form>
    </dialog>
  )
}
