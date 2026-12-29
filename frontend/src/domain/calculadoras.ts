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
/** cdi e ipca: a taxa esperada em cada mês do prazo, em % ao ano. */
export interface Cenario { valor: number; meses: number; cdi: number[]; ipca: number[] }

export const constante = (taxa: number, meses: number) => Array<number>(meses).fill(taxa)
/** Taxa única, em % ao ano, que dá o mesmo resultado que as taxas mês a mês. */
export const mediaAoAno = (taxas: number[]) => (taxas.reduce((f, t) => f * (1 + t / 100), 1) ** (1 / taxas.length) - 1) * 100

export const diasCorridos = (meses: number) => Math.round((meses * 365) / 12)

/** Tabela regressiva do IR, em %. */
export const aliquotaRegressiva = (dias: number) => (dias <= 180 ? 22.5 : dias <= 360 ? 20 : dias <= 720 ? 17.5 : 15)
export const aliquotaDe = (imposto: Imposto, dias: number) => (imposto === 'isento' ? 0 : imposto === 'cinco' ? 5 : aliquotaRegressiva(dias))

const aoDia = (taxaAno: number) => (1 + taxaAno / 100) ** (1 / 252) - 1
const DIAS_UTEIS_NO_MES = 21
type Papel = Pick<RendaFixa, 'tipo' | 'taxa'>
function fatorDoMes(i: Papel, c: Cenario, m: number) {
  if (i.tipo === 'prefixado') return (1 + i.taxa / 100) ** (1 / 12)
  if (i.tipo === 'ipca') return ((1 + c.ipca[m] / 100) * (1 + i.taxa / 100)) ** (1 / 12)
  // "110% do CDI" é 110% da taxa de cada dia útil, e não da taxa do ano.
  return (1 + aoDia(c.cdi[m]) * (i.taxa / 100)) ** DIAS_UTEIS_NO_MES
}
function brutoNoFim(i: Papel, c: Cenario) {
  let f = c.valor
  for (let m = 0; m < c.meses; m++) f *= fatorDoMes(i, c, m)
  return f
}
/** Imposto só incide sobre ganho. */
const descontar = (bruto: number, valor: number, aliquota: number) => Math.max(0, bruto - valor) * (aliquota / 100)

export function liquidoNoFim(i: RendaFixa, c: Cenario) {
  const bruto = brutoNoFim(i, c)
  return bruto - descontar(bruto, c.valor, aliquotaDe(i.imposto, diasCorridos(c.meses)))
}

/** Quanto sobraria, já sem o imposto, saindo no fim de cada mês. Começa no mês 0. */
export function evolucao(i: RendaFixa, c: Cenario) {
  let bruto = c.valor
  return Array.from({ length: c.meses + 1 }, (_, m) => {
    if (m) bruto *= fatorDoMes(i, c, m - 1)
    return bruto - descontar(bruto, c.valor, aliquotaDe(i.imposto, diasCorridos(m)))
  })
}

/** % do CDI que um CDB com IR regressivo teria de pagar para dar o mesmo valor líquido. */
function cdbQueEmpata(liquido: number, c: Cenario) {
  if (!c.cdi.every(t => t > 0)) return null
  let [a, b] = [0, 2000]
  for (let k = 0; k < 40; k++) {
    const taxa = (a + b) / 2
    if (liquidoNoFim({ nome: '', tipo: 'cdi', taxa, imposto: 'regressivo' }, c) < liquido) a = taxa
    else b = taxa
  }
  return (a + b) / 2
}

export function renderRendaFixa(i: RendaFixa, c: Cenario) {
  const aliquota = aliquotaDe(i.imposto, diasCorridos(c.meses))
  const bruto = brutoNoFim(i, c)
  const ir = descontar(bruto, c.valor, aliquota)
  const liquido = bruto - ir
  return {
    bruto, ir, aliquota, liquido,
    liquidoAoAno: ((liquido / c.valor) ** (12 / c.meses) - 1) * 100,
    equivaleCdi: i.imposto === 'regressivo' ? null : cdbQueEmpata(liquido, c),
  }
}
export type Resultado<T extends RendaFixa = RendaFixa> = T & ReturnType<typeof renderRendaFixa>

/** Do maior valor líquido para o menor. */
export const compararRendaFixa = <T extends RendaFixa>(lista: T[], c: Cenario): Resultado<T>[] =>
  lista.map(i => ({ ...i, ...renderRendaFixa(i, c) })).sort((a, b) => b.liquido - a.liquido)
