import type { NovoProvento } from '../../domain/modelos.ts'
import { hojeEmSaoPaulo, lerNumero } from '../../domain/regras.ts'
import { Dialogo } from './Dialogo.tsx'

interface Props { tickers: string[]; registrar: (p: NovoProvento) => Promise<unknown>; aoFechar: () => void }

export function NovoRendimento({ tickers, registrar, aoFechar }: Props) {
  return (
    <Dialogo titulo="Registrar rendimento" ajuda="Use o valor que caiu na conta, somando todas as cotas." aoFechar={aoFechar}
      enviar={f => registrar({ data: String(f.get('data')), ticker: String(f.get('ticker')), tipo: String(f.get('tipo')), valor: lerNumero(String(f.get('valor'))) })}>
      {() => <div className="campos">
        <label>Ativo<select name="ticker" required>{tickers.map(t => <option key={t}>{t}</option>)}</select></label>
        <label>Tipo<select name="tipo"><option>Rendimento</option><option>Dividendo</option><option>Juros sobre capital próprio</option></select></label>
        <label>Data<input type="date" name="data" required defaultValue={hojeEmSaoPaulo()} max={hojeEmSaoPaulo()} /></label>
        <label>Valor recebido<input name="valor" required inputMode="decimal" placeholder="0,00" /></label>
      </div>}
    </Dialogo>
  )
}
