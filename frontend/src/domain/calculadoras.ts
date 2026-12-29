// Contas das calculadoras. Taxas entram em % ao ano, como a pessoa digita.

/** Juros compostos com aporte no fim de cada mês. */
export interface PlanoLongoPrazo { inicial: number; aporte: number; taxa: number; anos: number; inflacao: number; corrigirAporte: boolean }
export interface AnoDoPlano { ano: number; investido: number; total: number; /** O total com o poder de compra de hoje. */ real: number }

export function longoPrazo(p: PlanoLongoPrazo): AnoDoPlano[] {
  const mes = (1 + p.taxa / 100) ** (1 / 12)
  const inflacao = 1 + p.inflacao / 100
  let [total, investido, aporte] = [p.inicial, p.inicial, p.aporte]
  const anos: AnoDoPlano[] = [{ ano: 0, investido, total, real: total }]
  for (let ano = 1; ano <= p.anos; ano++) {
    for (let m = 0; m < 12; m++) { total = total * mes + aporte; investido += aporte }
    anos.push({ ano, investido, total, real: total / inflacao ** ano })
    if (p.corrigirAporte) aporte *= inflacao
  }
  return anos
}

export type TipoRendaFixa = 'cdi' | 'prefixado' | 'ipca'
/** 'cinco': LCI, LCA, CRI, CRA e LIG emitidas a partir de 01/01/2027 (Lei 15.588/2026). */
export type Imposto = 'regressivo' | 'isento' | 'cinco'
export interface RendaFixa { nome: string; tipo: TipoRendaFixa; taxa: number; imposto: Imposto }
export interface Cenario { valor: number; meses: number; cdi: number; ipca: number }

export const diasCorridos = (meses: number) => Math.round((meses * 365) / 12)

/** Tabela regressiva do IR, em %. */
export const aliquotaRegressiva = (dias: number) => (dias <= 180 ? 22.5 : dias <= 360 ? 20 : dias <= 720 ? 17.5 : 15)

const aoDia = (taxaAno: number) => (1 + taxaAno / 100) ** (1 / 252) - 1
const taxaAoAno = (i: Pick<RendaFixa, 'tipo' | 'taxa'>, c: Cenario) => {
  if (i.tipo === 'prefixado') return i.taxa
  if (i.tipo === 'ipca') return ((1 + c.ipca / 100) * (1 + i.taxa / 100) - 1) * 100
  // "110% do CDI" é 110% da taxa de cada dia útil, e não da taxa do ano.
  return ((1 + aoDia(c.cdi) * (i.taxa / 100)) ** 252 - 1) * 100
}

export function renderRendaFixa(i: RendaFixa, c: Cenario) {
  const anos = c.meses / 12
  const regressiva = aliquotaRegressiva(diasCorridos(c.meses))
  const aliquota = i.imposto === 'isento' ? 0 : i.imposto === 'cinco' ? 5 : regressiva
  const ganho = c.valor * ((1 + taxaAoAno(i, c) / 100) ** anos - 1)
  // Imposto só incide sobre ganho.
  const ir = Math.max(0, ganho) * (aliquota / 100)
  const liquido = c.valor + ganho - ir

  // Quanto um CDB com IR regressivo teria de pagar para dar o mesmo valor líquido.
  const ganhoDoCdb = (liquido - c.valor) / (1 - regressiva / 100)
  const taxaDoCdb = ((1 + ganhoDoCdb / c.valor) ** (1 / anos) - 1) * 100
  const cdiDia = aoDia(c.cdi)
  return {
    bruto: c.valor + ganho, ir, aliquota, liquido,
    liquidoAoAno: ((liquido / c.valor) ** (1 / anos) - 1) * 100,
    equivaleCdi: cdiDia > 0 ? (aoDia(taxaDoCdb) / cdiDia) * 100 : null,
  }
}

/** Do maior valor líquido para o menor. */
export const compararRendaFixa = <T extends RendaFixa>(lista: T[], c: Cenario) =>
  lista.map(i => ({ ...i, ...renderRendaFixa(i, c) })).sort((a, b) => b.liquido - a.liquido)
