import { useState } from 'react'
import type { Aplicacao, Posicao } from '../../domain/modelos.ts'
import { dividirPorClasse } from '../../domain/regras.ts'
import { NOME_CLASSE } from '../formatters/formato.ts'
import { Abas } from './Abas.tsx'
import { Cartao } from './Cartao.tsx'
import { Rosca } from './Rosca.tsx'

export function CartaoDivisao({ posicoes, aplicacoes = [], total }: { posicoes: Posicao[]; aplicacoes?: Aplicacao[]; total: number }) {
  const [por, setPor] = useState<'ativo' | 'tipo'>('ativo')
  if (total === 0) return null

  const emRendaFixa = aplicacoes.reduce((s, a) => s + a.valor, 0)
  const fatias = (por === 'tipo'
    ? [...dividirPorClasse(posicoes).map(c => ({ nome: NOME_CLASSE[c.classe] as string, valor: c.valor })), ...(emRendaFixa > 0 ? [{ nome: 'Renda fixa', valor: emRendaFixa }] : [])]
    : [...posicoes.filter(p => p.valor).map(p => ({ nome: p.ticker, valor: p.valor! })), ...aplicacoes.filter(a => a.valor > 0).map(a => ({ nome: a.nome, valor: a.valor }))]
  ).sort((a, b) => b.valor - a.valor)

  return (
    <Cartao titulo="Divisão" acao={
      <Abas rotulo="Dividir por" valor={por} aoMudar={setPor} opcoes={[{ nome: 'Ativo', valor: 'ativo' }, { nome: 'Tipo', valor: 'tipo' }]} />}>
      <Rosca key={por} fatias={fatias} descricao="Divisão da carteira" centro={n => <><b>{n}</b>{por === 'tipo' ? 'tipos' : 'ativos'}</>} />
    </Cartao>
  )
}
