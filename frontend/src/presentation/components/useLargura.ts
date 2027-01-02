import { useLayoutEffect, useRef, useState } from 'react'

/** A largura disponível para um gráfico. Mede antes de desenhar, para ele não aparecer largo demais por um instante no celular. */
export function useLargura() {
  const caixa = useRef<HTMLDivElement>(null)
  const [largura, setLargura] = useState(600)
  useLayoutEffect(() => {
    if (caixa.current!.clientWidth > 0) setLargura(caixa.current!.clientWidth)
    const o = new ResizeObserver(([e]) => setLargura(e.contentRect.width))
    o.observe(caixa.current!)
    return () => o.disconnect()
  }, [])
  return { caixa, largura }
}
