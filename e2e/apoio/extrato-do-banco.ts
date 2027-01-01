import type { Sql } from './painel.ts'

const noBrasil = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
export const diasAtras = (n: number) => noBrasil(new Date(Date.now() - n * 864e5))
function mesesAtras(n: number) {
  const [ano, mes] = diasAtras(0).split('-').map(Number)
  return new Date(Date.UTC(ano, mes - 1 - n, 1)).toISOString().slice(0, 7)
}

/** Tudo no mês passado, para o resultado não depender do dia em que o teste roda. */
export async function gravarGastos(sql: Sql) {
  await sql(`INSERT INTO contas_do_banco (id, instituicao, nome, cartao, guarda, usado, limite) VALUES
    ('conta', 'Banco Exemplo', 'Conta', false, false, NULL, NULL), ('cartao', 'Banco Exemplo', 'Cartão', true, false, 50000, 200000)`)
  const passado = mesesAtras(1)
  const lancamentos = [
    ['salario', 'conta', `${passado}-05`, 'Salário Empresa Inventada', 300000, '01000000'],
    ['mercado-1', 'conta', `${passado}-06`, 'Mercadinho Azul', -20000, '10000000'],
    ['mercado-2', 'cartao', `${passado}-12`, 'Mercadinho Azul', -10000, '10000000'],
    ['cinema', 'conta', `${passado}-13`, 'Cinema Central', -5000, '21000000'],
    ['cofrinho', 'conta', `${passado}-15`, 'Dinheiro reservado Cofrinho Viagem', -30000, ''],
    ...[1, 2, 3].map(n => [`filmes-${n}`, 'cartao', `${mesesAtras(n)}-28`, 'Assinatura Filmes', -4000, '09000000']),
  ]
  for (const l of lancamentos) await sql('INSERT INTO lancamentos_do_banco (id, conta, data, descricao, centavos, categoria) VALUES ($1, $2, $3, $4, $5, $6)', l)
}

export async function gravarRendaFixa(sql: Sql) {
  await sql(`INSERT INTO renda_fixa (id, tipo, instituicao, nome, taxa, vencimento) VALUES
    ('cdb', 'titulo', 'Corretora Exemplo', 'CDB Exemplo', '110% do CDI', '2031-03-01'),
    ('conta', 'conta', 'Banco Exemplo', 'Saldo em conta', NULL, NULL), ('cofrinho', 'cofrinho', 'Banco Exemplo', 'Cofrinho Viagem', NULL, NULL)`)
  await sql(`INSERT INTO renda_fixa_valores (aplicacao, data, centavos, quantidade) VALUES ('cdb', $1, 100000, 1), ('cdb', $2, 100050, 1), ('conta', $3, 50000, NULL)`, [diasAtras(2), diasAtras(1), diasAtras(0)])
  await sql(`INSERT INTO renda_fixa_lancamentos (transacao, aplicacao, data, tipo, centavos) VALUES ('r', 'conta', $1, 'rendimento', 25), ('d', 'cofrinho', $2, 'deposito', 100000)`, [diasAtras(1), diasAtras(0)])
}
