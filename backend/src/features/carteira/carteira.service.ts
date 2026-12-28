import type { Consulta } from '../../infrastructure/banco.ts'
import { lerDados, lerOperacoes } from './carteira.repository.ts'
import { montarPainel } from './montar-painel.ts'
import { calcularSaldos } from './saldos.ts'

export const verPainel = async (c: Consulta, data?: string) => montarPainel(await lerDados(c), data)

/** Lança ErroDePedido se alguma venda passar do que havia na carteira. */
export async function conferirSaldos(c: Consulta) {
  calcularSaldos(await lerOperacoes(c))
}
