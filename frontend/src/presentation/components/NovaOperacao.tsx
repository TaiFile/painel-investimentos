import { useState } from 'react'
import type { NovaOperacao as Dados, Posicao, TipoOperacao } from '../../domain/modelos.ts'
import { hojeEmSaoPaulo, lerNumero } from '../../domain/regras.ts'
import { preco } from '../formatters/formato.ts'
import { Dialogo } from './Dialogo.tsx'

interface Props { posicoes: Posicao[]; registrar: (op: Dados) => Promise<unknown>; aoFechar: () => void }

export function NovaOperacao({ posicoes, registrar, aoFechar }: Props) {
  const [ticker, setTicker] = useState('')
  const [quantidade, setQuantidade] = useState('')
  const [unitario, setUnitario] = useState('')
  const conhecido = posicoes.some(p => p.ticker === ticker.trim())
  const total = lerNumero(quantidade) * lerNumero(unitario)

  return (
    <Dialogo titulo="Registrar operação" ajuda="Só anota no painel. Nada é comprado ou vendido na corretora." aoFechar={aoFechar}
      enviar={f => registrar({
        data: String(f.get('data')), tipo: f.get('tipo') as TipoOperacao, ticker,
        quantidade: lerNumero(quantidade), precoUnitario: lerNumero(unitario),
        nome: String(f.get('nome') ?? '').trim() || undefined,
        permitirRepetida: f.get('repetida') === 'on' || undefined,
      })}>
      {erro => <>
        <fieldset className="tipo">
          <legend>Tipo</legend>
          <label><input type="radio" name="tipo" value="compra" defaultChecked /> Compra</label>
          <label><input type="radio" name="tipo" value="venda" /> Venda</label>
        </fieldset>
        <div className="campos">
          <label>Ativo
            <input name="ticker" list="ativos" required autoComplete="off" placeholder="PETR4" value={ticker} onChange={e => setTicker(e.target.value.toUpperCase())} />
          </label>
          <label>Data<input type="date" name="data" required defaultValue={hojeEmSaoPaulo()} max={hojeEmSaoPaulo()} /></label>
          <label>Quantidade<input name="quantidade" required inputMode="decimal" value={quantidade} onChange={e => setQuantidade(e.target.value)} /></label>
          <label>Preço por unidade<input name="preco" required inputMode="decimal" placeholder="0,00" value={unitario} onChange={e => setUnitario(e.target.value)} /></label>
          {ticker.length >= 5 && !conhecido && <label className="largo">Nome do ativo, se for a primeira vez<input name="nome" autoComplete="off" /></label>}
        </div>
        <datalist id="ativos">{posicoes.map(p => <option key={p.ticker} value={p.ticker}>{p.nome}</option>)}</datalist>
        {total > 0 && <p>Total de <b>{preco(total)}</b></p>}
        {erro?.startsWith('Já existe') && <label><input type="checkbox" name="repetida" /> Foram mesmo duas operações iguais</label>}
      </>}
    </Dialogo>
  )
}
