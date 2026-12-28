import { useEffect, useState } from 'react'
import { preferencias } from '../infrastructure/preferencias.ts'

export function usePreferencias() {
  const [escondido, setEscondido] = useState(preferencias.lerEsconder)
  const [tema, setTema] = useState(preferencias.lerTema)
  useEffect(() => { document.documentElement.dataset.tema = tema }, [tema])
  return {
    escondido, tema,
    alternarValores: () => { preferencias.gravarEsconder(!escondido); setEscondido(!escondido) },
    alternarTema: () => { const t = tema === 'escuro' ? 'claro' : 'escuro'; preferencias.gravarTema(t); setTema(t) },
  }
}
