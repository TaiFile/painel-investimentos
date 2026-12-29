import { useFocus, useTaxas } from '../../application/useMercado.ts'
import { textoOuNada, useSalvo } from '../../application/useSalvo.ts'
import { aliquotaRegressiva, compararRendaFixa, constante, diasCorridos, type Imposto, mediaAoAno, type TipoRendaFixa } from '../../domain/calculadoras.ts'
import type { Focus } from '../../domain/modelos.ts'
import { projetarFocus } from '../../domain/projecao.ts'
import { hojeEmSaoPaulo, lerNumero } from '../../domain/regras.ts'
import { dataCheia, decimal, preco } from '../formatters/formato.ts'
import { Abas } from './Abas.tsx'
import { AnaliseRendaFixa } from './AnaliseRendaFixa.tsx'
import { CampoNumero } from './CampoNumero.tsx'
import { Cartao } from './Cartao.tsx'

interface Linha { id: number; nome: string; tipo: TipoRendaFixa; taxa: string; imposto: Imposto }
type Base = 'focus' | 'hoje'
/** cdi e ipca null: seguem a base escolhida até a pessoa digitar outros. */
interface Campos { valor: string; meses: string; base?: Base; cdi: string | null; ipca: string | null; linhas: Linha[] }
const EXEMPLO: Campos = { valor: '10.000', meses: '24', base: 'focus', cdi: null, ipca: null, linhas: [
  { id: 1, nome: 'CDB', tipo: 'cdi', taxa: '110', imposto: 'regressivo' },
  { id: 2, nome: 'LCI ou LCA', tipo: 'cdi', taxa: '92', imposto: 'isento' },
  { id: 3, nome: 'Tesouro IPCA+', tipo: 'ipca', taxa: '7', imposto: 'regressivo' },
] }
const SUFIXO = { cdi: '% do CDI', prefixado: '% ao ano', ipca: '% + IPCA' } as const
const MAXIMO = 8
const linhaServe = (l: any) => typeof l?.id === 'number' && typeof l.nome === 'string' && typeof l.taxa === 'string'
  && l.tipo in SUFIXO && ['regressivo', 'isento', 'cinco'].includes(l.imposto)
const serve = (v: any) => [undefined, 'focus', 'hoje'].includes(v.base) && typeof v.valor === 'string' && typeof v.meses === 'string' && textoOuNada(v.cdi) && textoOuNada(v.ipca)
  && Array.isArray(v.linhas) && v.linhas.length > 0 && v.linhas.length <= MAXIMO && v.linhas.every(linhaServe)

function TabelaFocus({ focus }: { focus: Focus }) {
  const anos = [...new Set([...focus.selic, ...focus.ipca].map(p => p.ano))].sort()
  const de = (l: Focus['selic'], ano: number) => { const p = l.find(x => x.ano === ano); return p ? `${decimal(p.valor)}%` : '–' }
  return (
    <details>
      <summary>Ver as projeções do Focus</summary>
      <div className="rolar">
        <table className="tabela" aria-label="Projeções do Focus">
          <thead><tr><th scope="col">Ano</th><th scope="col">Selic no fim do ano</th><th scope="col">IPCA do ano</th></tr></thead>
          <tbody>{anos.map(a => <tr key={a}><th scope="row">{a}</th><td>{de(focus.selic, a)}</td><td>{de(focus.ipca, a)}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="suave">O CDI acompanha a Selic, que vai aos poucos da taxa de hoje até a projeção de cada ano. O IPCA usa a projeção de cada ano. Depois de {anos.at(-1)}, repete a última. São medianas do que o mercado espera, e o mercado erra.</p>
    </details>
  )
}

export function ComparadorRendaFixa() {
  const taxas = useTaxas()
  const { dados: focus, carregando: buscandoFocus } = useFocus()
  const [campos, setCampos] = useSalvo('renda-fixa', EXEMPLO, serve)
  const { valor, meses, linhas } = campos
  const trocar = (m: Partial<Campos>) => setCampos(c => ({ ...c, ...m }))
  const setLinhas = (fn: (l: Linha[]) => Linha[]) => setCampos(c => ({ ...c, linhas: fn(c.linhas) }))
  const prazo = lerNumero(meses)
  const prazoServe = Number.isInteger(prazo) && prazo >= 1 && prazo <= 480
  // Sem o Focus, cai para as taxas de hoje e avisa.
  const base: Base = focus ? campos.base ?? 'focus' : 'hoje'
  const projecao = base === 'focus' && focus && prazoServe ? projetarFocus(focus, taxas, hojeEmSaoPaulo(), prazo) : null
  const sugerido = projecao ? { cdi: mediaAoAno(projecao.cdi), ipca: mediaAoAno(projecao.ipca) } : base === 'focus' ? null : taxas && { cdi: taxas.cdi, ipca: taxas.ipca12m }
  const cdi = campos.cdi ?? (sugerido?.cdi != null ? decimal(sugerido.cdi) : '')
  const ipca = campos.ipca ?? (sugerido?.ipca != null ? decimal(sugerido.ipca) : '')
  const digitou = campos.cdi !== null || campos.ipca !== null
  const mudar = (id: number, m: Partial<Linha>) => setLinhas(l => l.map(x => (x.id === id ? { ...x, ...m } : x)))

  const c = { valor: lerNumero(valor), meses: prazo, cdi: lerNumero(cdi), ipca: lerNumero(ipca) }
  const investimentos = linhas.map(l => ({ ...l, nome: l.nome.trim() || 'Sem nome', taxa: lerNumero(l.taxa) }))
  const usa = (t: TipoRendaFixa) => linhas.some(l => l.tipo === t)
  const valida = (t: number) => t >= 0 && t <= 100
  const problema =
    !(c.valor > 0 && c.valor <= 1e9) ? 'Informe quanto você quer aplicar.'
      : !prazoServe ? 'O prazo vai de 1 a 480 meses, sem casas decimais.'
        : usa('cdi') && !valida(c.cdi) ? 'Informe o CDI esperado para o período.'
          : usa('ipca') && !valida(c.ipca) ? 'Informe o IPCA esperado para o período.'
            : investimentos.find(i => !(i.taxa > 0 && i.taxa <= (i.tipo === 'cdi' ? 500 : 100))) ? 'Confira a taxa de cada investimento.' : null

  // Com o Focus, cada mês tem a sua taxa. O que a pessoa digita vale igual do começo ao fim.
  const mesAMes = (qual: 'cdi' | 'ipca') => (campos[qual] === null && projecao ? projecao[qual] : constante(c[qual] || 0, prazo))
  const cenario = problema ? null : { valor: c.valor, meses: prazo, cdi: mesAMes('cdi'), ipca: mesAMes('ipca') }
  const resultado = cenario ? compararRendaFixa(investimentos, cenario) : []
  const maiorGanho = Math.max(...resultado.map(r => r.liquido - c.valor), 0.01)
  const [melhor, segundo] = resultado

  return (
    <div className="pilha">
      <Cartao titulo="Quanto e por quanto tempo" acao={<button className="excluir" onClick={() => setCampos(EXEMPLO)}>Voltar ao exemplo</button>}>
        <div className="controles">
          <p>Juros e inflação até o fim do prazo</p>
          <Abas<Base | 'digitado'> rotulo="Base dos juros e da inflação" valor={digitou ? 'digitado' : base}
            aoMudar={b => { if (b !== 'digitado') trocar({ base: b, cdi: null, ipca: null }) }}
            opcoes={[...(focus ? [{ nome: 'Projeção do Focus', valor: 'focus' as const }] : []), { nome: 'Taxas de hoje', valor: 'hoje' as const }]} />
        </div>
        <div className="campos quatro">
          <CampoNumero rotulo="Valor aplicado" valor={valor} aoMudar={v => trocar({ valor: v })} sufixo="R$" />
          <CampoNumero rotulo="Prazo" valor={meses} aoMudar={v => trocar({ meses: v })} sufixo="meses" />
          <CampoNumero rotulo="CDI esperado" valor={cdi} aoMudar={v => trocar({ cdi: v })} sufixo="% ao ano" />
          <CampoNumero rotulo="IPCA esperado" valor={ipca} aoMudar={v => trocar({ ipca: v })} sufixo="% ao ano" />
        </div>
        {!focus && !buscandoFocus && <p className="aviso">Não consegui buscar o Focus agora. Usando as taxas de hoje.</p>}
        <p className="suave">{digitou ? 'Usando o que você digitou. Escolha uma base acima para voltar às taxas sugeridas.'
          : base === 'focus' && focus ? `Médias para ${meses} meses pelo Relatório Focus, do Banco Central, com projeções até ${dataCheia(focus.data)}.${focus.antigo ? ' O Banco Central não respondeu agora; é a última que chegou.' : ''}`
            : 'Supõe que o CDI e o IPCA de hoje não mudem até o fim do prazo.'} Você pode digitar outros valores.</p>
        {focus && <TabelaFocus focus={focus} />}
      </Cartao>

      <Cartao titulo="Investimentos" acao={<button className="botao discreto" disabled={linhas.length >= MAXIMO}
        onClick={() => setLinhas(l => [...l, { id: [1, 2, 3, 4, 5, 6, 7, 8].find(n => !l.some(x => x.id === n))!, nome: `Investimento ${l.length + 1}`, tipo: 'prefixado', taxa: '13', imposto: 'regressivo' }])}>Adicionar</button>}>
        <ul className="investimentos">
          {linhas.map(l => (
            <li key={l.id}>
              <fieldset>
                <legend className="escondido">{l.nome}</legend>
                <label>Nome<input value={l.nome} maxLength={40} onChange={e => mudar(l.id, { nome: e.target.value })} /></label>
                <label>Tipo<select value={l.tipo} onChange={e => mudar(l.id, { tipo: e.target.value as TipoRendaFixa })}>
                  <option value="cdi">Segue o CDI</option><option value="prefixado">Prefixado</option><option value="ipca">IPCA + taxa</option>
                </select></label>
                <CampoNumero rotulo="Taxa" valor={l.taxa} aoMudar={taxa => mudar(l.id, { taxa })} sufixo={SUFIXO[l.tipo]} />
                <label>Imposto de renda<select value={l.imposto} onChange={e => mudar(l.id, { imposto: e.target.value as Imposto })}>
                  <option value="regressivo">Regressivo</option><option value="isento">Isento</option><option value="cinco">5% (LCI e LCA novas)</option>
                </select></label>
                <button className="excluir" onClick={() => setLinhas(x => x.filter(y => y.id !== l.id))} disabled={linhas.length === 1} aria-label={`Tirar ${l.nome}`}>Tirar</button>
              </fieldset>
            </li>
          ))}
        </ul>
        <details>
          <summary>Qual imposto escolher?</summary>
          <ul className="explicacao">
            <li><b>Regressivo:</b> CDB, Tesouro Direto e debêntures comuns. 22,5% até 180 dias, 20% até 360, 17,5% até 720 e 15% acima disso.</li>
            <li><b>Isento:</b> debêntures incentivadas, e LCI, LCA, CRI e CRA emitidas até 31/12/2026.</li>
            <li><b>5%:</b> LCI, LCA, CRI e CRA emitidas a partir de 01/01/2027 (Lei 15.588/2026).</li>
          </ul>
        </details>
      </Cartao>

      <Cartao titulo={problema ? 'Resultado' : `Quanto você recebe depois de ${c.meses} ${c.meses === 1 ? 'mês' : 'meses'}`}>
        {problema ? <p className="aviso" role="alert">{problema}</p> : <>
          {segundo && <p>{melhor.liquido - segundo.liquido < 0.01 ? <>{melhor.nome} e {segundo.nome} rendem o mesmo.</> : <><b>{melhor.nome}</b> rende {preco(melhor.liquido - segundo.liquido)} a mais que {segundo.nome}, já descontado o imposto.</>}</p>}
          <ol className="ranking" aria-label="Resultado da comparação">
            {resultado.map(r => (
              <li key={r.id}>
                <div><b>{r.nome}</b><b className="num">{preco(r.liquido)}</b></div>
                <span className="trilho-ganho"><i style={{ width: `${Math.max(1, ((r.liquido - c.valor) / maiorGanho) * 100)}%` }} /></span>
                <small>Rende {preco(r.liquido - c.valor)} líquidos, ou {decimal(r.liquidoAoAno)}% ao ano. {r.aliquota ? `Imposto de ${decimal(r.aliquota, 1)}%: ${preco(r.ir)}.` : 'Sem imposto.'}
                  {r.equivaleCdi !== null && <> Empata com um CDB de {decimal(r.equivaleCdi, 0)}% do CDI.</>}</small>
              </li>
            ))}
          </ol>
          <p className="suave">Conta para quem fica até o fim ({diasCorridos(c.meses)} dias; no regressivo, IR de {decimal(aliquotaRegressiva(diasCorridos(c.meses)), 1)}%). Não inclui a taxa de custódia do Tesouro nem o risco de cada emissor.</p>
        </>}
      </Cartao>
      {cenario && <AnaliseRendaFixa resultado={resultado} cenario={cenario} />}
    </div>
  )
}
