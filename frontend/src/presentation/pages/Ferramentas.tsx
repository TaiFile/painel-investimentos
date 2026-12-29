import { CalculadoraLongoPrazo } from '../components/CalculadoraLongoPrazo.tsx'
import { ComparadorRendaFixa } from '../components/ComparadorRendaFixa.tsx'
import { PainelIndices } from '../components/PainelIndices.tsx'

const FERRAMENTAS = [
  { id: 'longo-prazo', nome: 'Longo prazo', Tela: CalculadoraLongoPrazo },
  { id: 'renda-fixa', nome: 'Renda fixa', Tela: ComparadorRendaFixa },
  { id: 'indices', nome: 'Índices', Tela: PainelIndices },
]

export function Ferramentas({ aberta }: { aberta: string }) {
  const { id, Tela } = FERRAMENTAS.find(f => f.id === aberta) ?? FERRAMENTAS[0]
  return <>
    <nav className="abas soltas" aria-label="Ferramentas">
      {FERRAMENTAS.map(f => <a key={f.id} href={`#/ferramentas/${f.id}`} aria-current={f.id === id ? 'page' : undefined}>{f.nome}</a>)}
    </nav>
    <Tela />
  </>
}
