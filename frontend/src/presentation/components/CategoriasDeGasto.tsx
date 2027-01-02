import { useState } from 'react'
import type { GastoPorCategoria } from '../../domain/modelos.ts'
import { lerNumero } from '../../domain/regras.ts'
import { decimal, parte, useDinheiro } from '../formatters/formato.ts'
import { Cartao } from './Cartao.tsx'
import { Dialogo } from './Dialogo.tsx'

interface Props {
  categorias: GastoPorCategoria[]
  total: number
  /** Com o que se compara, como "novembro até o dia 12". */
  comparado: string
  escolhida: string
  escolher: (categoria: string) => void
  limitar: (categoria: string, valor: number | null) => Promise<unknown>
}

export function CategoriasDeGasto({ categorias, total, comparado, escolhida, escolher, limitar }: Props) {
  const { reais } = useDinheiro()
  const [aberta, setAberta] = useState<GastoPorCategoria | null>(null)
  const visiveis = categorias.filter(c => c.vezes > 0 || c.valor !== 0 || c.limite !== null)
  // Gasto e limite na mesma escala, para a marca do limite fazer sentido.
  const maior = Math.max(1, ...visiveis.flatMap(c => [c.valor, c.limite ?? 0]))
  return (
    <Cartao titulo="Para onde foi" acao={<span className="suave">comparado com {comparado}</span>}>
      {visiveis.length === 0 ? <p className="suave">Nenhum gasto neste mês.</p> : <>
        <ul className="categorias">
          {visiveis.map(c => {
            const passou = c.limite !== null && c.valor > c.limite
            return (
              <li key={c.categoria}>
                <div>
                  <button className="nome" aria-pressed={c.categoria === escolhida} onClick={() => escolher(c.categoria === escolhida ? '' : c.categoria)}>{c.categoria}</button>
                  <span><b>{reais(c.valor)}</b>{total > 0 && <span className="suave"> {parte((c.valor / total) * 100)}</span>}</span>
                </div>
                <div className={`barra-gasto ${passou ? 'passou' : ''}`}>
                  <i style={{ width: `${(Math.max(0, c.valor) / maior) * 100}%` }} />
                  {c.limite !== null && <hr style={{ left: `${(c.limite / maior) * 100}%` }} />}
                </div>
                <div>
                  <small>{c.antes === 0 ? 'Sem gasto no mês anterior' : c.valor === c.antes ? 'Igual' : `${reais(Math.abs(c.valor - c.antes))} a ${c.valor > c.antes ? 'mais' : 'menos'}`}</small>
                  <button className="mais" onClick={() => setAberta(c)} aria-label={`Limite de ${c.categoria}`}>
                    {c.limite === null ? 'Pôr limite' : passou ? `Passou ${reais(c.valor - c.limite)} do limite` : `Restam ${reais(c.limite - c.valor)}`}</button>
                </div>
              </li>
            )
          })}
        </ul>
        <p className="fontes">Toque no nome para ver só os lançamentos daquela categoria.</p>
      </>}
      {aberta && (
        <Dialogo titulo="Salvar limite" ajuda={`Quanto você quer gastar por mês em ${aberta.categoria}. Deixe vazio para tirar o limite.`} aoFechar={() => setAberta(null)}
          enviar={f => { const v = String(f.get('valor')).trim(); return limitar(aberta.categoria, v ? lerNumero(v) : null) }}>
          {() => <div className="campos"><label>Limite por mês<input name="valor" inputMode="decimal" placeholder="0,00" autoComplete="off" defaultValue={aberta.limite === null ? '' : decimal(aberta.limite)} /></label></div>}
        </Dialogo>
      )}
    </Cartao>
  )
}
