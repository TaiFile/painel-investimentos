import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { CartaoDivisao } from '../../src/presentation/components/CartaoDivisao.tsx'
import { GraficoLinha } from '../../src/presentation/components/GraficoLinha.tsx'
import { TabelaPosicoes } from '../../src/presentation/components/TabelaPosicoes.tsx'
import { Variacao } from '../../src/presentation/components/Variacao.tsx'
import { dataLonga, pct, ValoresEscondidos } from '../../src/presentation/formatters/formato.ts'
import { limpo, painel, posicao } from '../apoio/exemplos.ts'

test('formata no padrão brasileiro, sem trocar o dia pelo fuso', () => {
  expect(pct(-1.5)).toBe('−1,50%')
  expect(pct(0)).toBe('0,00%')
  expect(dataLonga('2026-12-23')).toBe('quarta-feira, 23 de dezembro')
})

test('a variação usa seta e tom, não só cor', () => {
  const { container, rerender } = render(<Variacao n={1}>x</Variacao>)
  expect(container.querySelector('.alta svg')).toBeInTheDocument()
  rerender(<Variacao n={0}>x</Variacao>)
  expect(container.querySelector('svg')).not.toBeInTheDocument()
})

test('a tabela ordena ao clicar no título e inverte no segundo clique', async () => {
  render(<TabelaPosicoes posicoes={painel().posicoes} />)
  const ordem = () => screen.getAllByRole('rowheader').map(c => c.querySelector('b')!.textContent)
  expect(ordem()).toEqual(['FICT11', 'EXMP3'])
  await userEvent.click(screen.getByRole('button', { name: /Resultado/ }))
  expect(ordem()).toEqual(['EXMP3', 'FICT11'])
  await userEvent.click(screen.getByRole('button', { name: /Resultado/ }))
  expect(ordem()).toEqual(['FICT11', 'EXMP3'])
})

test('preço de outro dia aparece com a data', () => {
  render(<TabelaPosicoes posicoes={[posicao({ precoAntigo: true, dataPreco: '2026-01-02' })]} />)
  expect(screen.getByText('Preço de 02/01')).toBeInTheDocument()
})

test('esconder valores tapa o dinheiro, mas mantém a porcentagem', () => {
  render(<ValoresEscondidos.Provider value><TabelaPosicoes posicoes={[posicao()]} /></ValoresEscondidos.Provider>)
  const linha = within(screen.getAllByRole('row')[1])
  expect(linha.getAllByText('R$ ••••')).toHaveLength(2)
  expect(linha.getByText('+10,0%')).toBeInTheDocument()
})

test('a divisão junta o excesso em Outros e troca para tipo', async () => {
  const muitos = Array.from({ length: 10 }, (_, i) => posicao({ ticker: `AAA${i}3`, valor: 10 }))
  render(<CartaoDivisao posicoes={muitos} total={100} />)
  expect(screen.getAllByRole('listitem')).toHaveLength(8)
  expect(limpo(screen.getByText('Outros').parentElement!.textContent)).toBe('OutrosR$ 30,0030%')
  await userEvent.click(screen.getByRole('button', { name: 'Tipo' }))
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
})

test('o gráfico é percorrido pelo teclado e para nas pontas', () => {
  render(<GraficoLinha datas={['2026-01-01', '2026-01-02', '2026-01-03']} series={[{ nome: 'V', valores: [1, 2, 3], tom: 'principal' }]} eixo={String} descricao="Teste." ler={i => <>ponto {i}</>} />)
  const g = screen.getByRole('img')
  expect(screen.getByText('ponto 2')).toBeInTheDocument()
  fireEvent.keyDown(g, { key: 'ArrowLeft' })
  expect(screen.getByText('ponto 1')).toBeInTheDocument()
  for (let i = 0; i < 5; i++) fireEvent.keyDown(g, { key: 'ArrowLeft' })
  expect(screen.getByText('ponto 0')).toBeInTheDocument()
})
