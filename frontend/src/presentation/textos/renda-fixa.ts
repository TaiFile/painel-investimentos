// Transforma os fatos da análise em frases. Descreve e compara; não manda comprar.
import { garantiaPeloNome, temCarencia } from '../../domain/analise-renda-fixa.ts'
import { aliquotaRegressiva, type Cenario, diasCorridos, mediaAoAno, type Resultado } from '../../domain/calculadoras.ts'
import { decimal, preco } from '../formatters/formato.ts'

const LIMITE_FGC = 250_000
const pct = (n: number) => `${decimal(n)}%`
export const meses = (n: number) => `${n} ${n === 1 ? 'mês' : 'meses'}`

export function porQue(primeiro: Resultado, segundo: Resultado) {
  const antes = primeiro.bruto - segundo.bruto
  const menosIr = segundo.ir - primeiro.ir
  if (antes > 0.005) {
    const comeco = `Antes do imposto, rende ${preco(antes)} a mais que ${segundo.nome}`
    if (menosIr > 0.005) return `${comeco}, e ainda paga ${preco(menosIr)} a menos de IR.`
    if (menosIr < -0.005) return `${comeco}. Mesmo pagando ${preco(-menosIr)} a mais de IR, continua na frente.`
    return `${comeco}, e nenhum dos dois paga mais imposto que o outro.`
  }
  return antes < -0.005 ? `Antes do imposto, rende ${preco(-antes)} a menos que ${segundo.nome}. Passa na frente porque paga ${preco(menosIr)} a menos de IR.`
    : `Rende o mesmo que ${segundo.nome} antes do imposto, e paga ${preco(menosIr)} a menos de IR.`
}

export function prosEContras(r: Resultado, c: Cenario) {
  const pros: string[] = [], contras: string[] = []
  const [cdiAgora, cdiNoFim] = [c.cdi[0], c.cdi.at(-1)!]

  if (r.tipo === 'cdi') {
    pros.push('Se os juros subirem, passa a render mais. O saldo quase não oscila no caminho.')
    contras.push(cdiNoFim < cdiAgora - 0.25 ? `Os juros devem cair: o CDI sai de ${pct(cdiAgora)} e chega a ${pct(cdiNoFim)} no fim do prazo.` : 'Se os juros caírem, rende menos que o previsto aqui.')
  } else if (r.tipo === 'prefixado') {
    pros.push(`A taxa já está travada: ${pct(r.taxa)} ao ano, mesmo que os juros caiam.`)
    contras.push('Se os juros ou a inflação subirem, continua na mesma taxa.', 'Sair antes do fim pode dar prejuízo.')
  } else {
    pros.push(`Protege da inflação: rende ${pct(r.taxa)} ao ano acima dela, antes do imposto.`)
    contras.push('O preço oscila no caminho: sair antes do fim pode dar prejuízo.')
    if (r.aliquota) contras.push('O imposto pega também a parte que só repõe a inflação.')
  }

  if (r.imposto === 'regressivo') {
    contras.push(`Paga ${decimal(r.aliquota, 1)}% de IR: ${preco(r.ir)} no fim.`)
    const melhora = Array.from({ length: 24 }, (_, k) => c.meses + k + 1).find(m => aliquotaRegressiva(diasCorridos(m)) < r.aliquota)
    if (melhora) pros.push(`Ficando mais ${meses(melhora - c.meses)}, o IR cai para ${decimal(aliquotaRegressiva(diasCorridos(melhora)), 1)}%.`)
  } else {
    pros.push(`${r.imposto === 'isento' ? 'Não paga IR' : 'Paga só 5% de IR'}${r.equivaleCdi === null ? '.' : `: um CDB teria de pagar ${decimal(r.equivaleCdi, 0)}% do CDI para empatar.`}`)
  }

  const garantia = garantiaPeloNome(r.nome)
  if (garantia === 'fgc') {
    if (r.liquido <= LIMITE_FGC) pros.push('Tem a garantia do FGC, de até R$ 250 mil por CPF em cada instituição.')
    else contras.push('Passa dos R$ 250 mil por CPF que o FGC garante em cada instituição.')
  } else if (garantia === 'tesouro') pros.push('Quem garante o pagamento é o Tesouro Nacional.')
  else if (garantia === 'sem') contras.push('Não tem FGC: se o emissor não pagar, você pode perder dinheiro.')
  else contras.push('Confira se tem a garantia do FGC e quem é o emissor.')
  if (temCarencia(r.nome)) contras.push('Costuma ter um prazo mínimo sem poder resgatar.')
  return { pros, contras }
}

export function ganhoReal(r: Resultado, c: Cenario) {
  const real = ((1 + r.liquidoAoAno / 100) / (1 + mediaAoAno(c.ipca) / 100) - 1) * 100
  return real >= 0 ? `Descontados o imposto e a inflação esperada, ${r.nome} aumenta seu poder de compra em ${pct(real)} ao ano.`
    : `Descontados o imposto e a inflação esperada, ${r.nome} perde ${pct(-real)} de poder de compra por ano.`
}
