import '@fontsource-variable/hanken-grotesk/wght.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './presentation/App.tsx'
import './presentation/styles/estilo.css'

createRoot(document.getElementById('raiz')!).render(<StrictMode><App /></StrictMode>)
