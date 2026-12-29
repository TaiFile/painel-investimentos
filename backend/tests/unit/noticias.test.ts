import { describe, expect, test } from 'vitest'
import { classificar } from '../../src/features/noticias/classificar.ts'
import { lerRss } from '../../src/features/noticias/ler-rss.ts'
import { rss } from '../apoio/internet-falsa.ts'

const item = (titulo: string, categorias: string[] = []) => ({ titulo, categorias, url: 'https://x', publicadaEm: '2026-01-01T00:00:00Z' })

describe('o que entra em cada aba', () => {
  test.each([
    ['Ibovespa fecha em alta', ['Mercados'], 'brasil'],
    ['Empresa tem lucro maior', ['Mercados', 'Balanços'], 'brasil'],
    ['LCI e LCA vão pagar imposto', [], 'brasil'],
    ['Bitcoin recua com juros altos', ['Mercados', 'Criptomoedas'], 'bitcoin'],
    ['Moeda digital bate recorde', ['Bitcoin'], 'bitcoin'],
    ['Bolsa de Nova York cai', ['Mercados', 'EUA'], null],
    ['Protesto na capital', ['Mundo'], null],
    ['Tribunal escolhe ministros', ['Política'], null],
    ['O segredo das salas VIP', ['Negócios', 'Turismo'], null],
  ])('%s → %s', (titulo, categorias, tema) => { expect(classificar(item(titulo, categorias), false)).toBe(tema) })

  test('de um site de cripto, só entra o que fala de bitcoin', () => {
    expect(classificar(item('Banco Central aprova regra', ['BTCBRL', 'BTCNEWS']), true)).toBeNull()
    expect(classificar(item('BTC tem pior mês', ['BTCBRL']), true)).toBe('bitcoin')
  })
})

describe('leitura do feed', () => {
  test('limpa o título e guarda só o necessário', () => {
    const [i] = lerRss(rss([{ titulo: 'Lucro de R$ 10 &#8220;bi&#8221; &lt;b&gt;hoje&lt;/b&gt;', link: 'https://www.site.com.br/a/', categorias: ['Mercados'], quando: new Date('2026-01-02T03:04:05Z') }]), 'site.com.br')
    expect(i).toEqual({ titulo: 'Lucro de R$ 10 “bi” hoje', url: 'https://www.site.com.br/a/', publicadaEm: '2026-01-02T03:04:05.000Z', categorias: ['Mercados'] })
  })
  test.each(['javascript:alert(1)', 'http://site.com.br/a', 'https://outro.com/a', 'https://falsosite.com.br/a', 'nada'])('recusa o link %s', link => {
    expect(lerRss(rss([{ titulo: 'Bolsa', link }]), 'site.com.br')).toEqual([])
  })
  test('página de erro no lugar do feed vira falha', () => {
    expect(() => lerRss('<html><body>Bloqueado</body></html>', 'site.com.br')).toThrow('não é um feed')
  })
  test('não expande entidades maliciosas', () => {
    const bomba = `<?xml version="1.0"?><!DOCTYPE r [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "${'&a;'.repeat(50)}"><!ENTITY c "${'&b;'.repeat(50)}"><!ENTITY d "${'&c;'.repeat(50)}">]><rss><channel><item><title>&d;</title><link>https://site.com.br/a</link><pubDate>Fri, 02 Jan 2026 00:00:00 GMT</pubDate></item></channel></rss>`
    let tamanho = 0
    try { tamanho = lerRss(bomba, 'site.com.br')[0]?.titulo.length ?? 0 } catch { /* recusar também serve */ }
    expect(tamanho).toBeLessThan(10_000)
  })
})
