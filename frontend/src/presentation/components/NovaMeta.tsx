import type { NovaMeta as Dados } from '../../domain/modelos.ts'
import { lerNumero } from '../../domain/regras.ts'
import { Dialogo } from './Dialogo.tsx'

export function NovaMeta({ registrar, aoFechar }: { registrar: (m: Dados) => Promise<unknown>; aoFechar: () => void }) {
  return (
    <Dialogo titulo="Criar meta" ajuda="A meta acompanha o valor da sua carteira de bolsa." aoFechar={aoFechar}
      enviar={f => registrar({ nome: String(f.get('nome')), valorAlvo: lerNumero(String(f.get('valor'))), prazo: String(f.get('prazo')) || undefined })}>
      {() => <div className="campos">
        <label className="largo">Nome<input name="nome" required maxLength={60} placeholder="Primeiros R$ 10 mil" /></label>
        <label>Valor da carteira<input name="valor" required inputMode="decimal" placeholder="10.000,00" /></label>
        <label>Até quando (opcional)<input type="date" name="prazo" /></label>
      </div>}
    </Dialogo>
  )
}
