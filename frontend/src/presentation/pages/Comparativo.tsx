import { useComparativo } from '../../application/useMercado.ts'
import { useSalvo } from '../../application/useSalvo.ts'
import { compararDesde, comPercentual, mesesAntes } from '../../domain/calculadoras.ts'
import type { Comparativo as Dados, LinhaDoComparativo } from '../../domain/modelos.ts'
import { hojeEmSaoPaulo, lerNumero } from '../../domain/regras.ts'
import { Abas } from '../components/Abas.tsx'
import { CampoNumero } from '../components/CampoNumero.tsx'
import { Cartao } from '../components/Cartao.tsx'
import { GraficoComparacao } from '../components/GraficoComparacao.tsx'
import { Variacao } from '../components/Variacao.tsx'
import { dataCheia, decimal, pct, preco, precoComSinal } from '../formatters/formato.ts'

type Periodo = '1' | '6' | '12' | '60' | 'data'
const PERIODOS: { nome: string; valor: Periodo }[] = [
  { nome: '1 mês', valor: '1' }, { nome: '6 meses', valor: '6' }, { nome: '1 ano', valor: '12' }, { nome: '5 anos', valor: '60' }, { nome: 'Outra data', valor: 'data' }]
const CORES = 8
/** vagas null: a sugestão, até a pessoa escolher. Cada escolhido ocupa uma cor e fica com ela até sair. */
interface Campos { valor: string; periodo: Periodo; data: string; cdi: string; contra: string; vagas: (string | null)[] | null }
const EXEMPLO: Campos = { valor: '1.000', periodo: '12', data: '', cdi: '100', contra: 'cdi', vagas: null }
const serve = (v: any) => [v.valor, v.data, v.cdi, v.contra].every(x => typeof x === 'string') && PERIODOS.some(p => p.valor === v.periodo)
  && (v.vagas === null || (Array.isArray(v.vagas) && v.vagas.length === CORES && v.vagas.every((x: unknown) => x === null || typeof x === 'string')))

const sugestao = (d: Dados) => {
  const ids = [...d.investimentos.slice(0, 3).map(i => i.id), ...['cdi', 'ipca', 'ibovespa'].filter(id => d.indices.some(i => i.id === id))]
  return Array.from({ length: CORES }, (_, k) => ids[k] ?? null)
}

/** Quanto o mesmo dinheiro teria virado em cada investimento da pessoa e em cada índice. */
export function Comparativo({ versao }: { versao: number }) {
  const hoje = hojeEmSaoPaulo()
  const [campos, setCampos] = useSalvo('comparativo', EXEMPLO, serve)
  const mudar = (m: Partial<Campos>) => setCampos(c => ({ ...c, ...m }))
  const maisAntiga = mesesAntes(hoje, 120)
  const umAno = mesesAntes(hoje, 12)
  const dataServe = campos.data >= maisAntiga && campos.data < hoje
  const desde = campos.periodo !== 'data' ? mesesAntes(hoje, Number(campos.periodo)) : dataServe ? campos.data : umAno
  const { dados, erro, carregando, repetir } = useComparativo(desde, versao)
  const voltar = <a className="voltar" href="#/ativos">Todos os ativos</a>

  if (!dados) return <div className="pilha">{voltar}<section className="cartao">{erro
    ? <><p className="aviso" role="alert">{erro}</p><div><button className="botao discreto" onClick={repetir}>Tentar de novo</button></div></>
    : <p className="suave" role="status">Buscando os preços e os índices. Na primeira vez leva alguns segundos…</p>}</section></div>

  const todas = [...dados.investimentos, ...dados.indices]
  // Quem saiu da carteira deixa a vaga livre.
  const vagas = (campos.vagas ?? sugestao(dados)).map(id => (todas.some(o => o.id === id) ? id : null))
  const alternar = (id: string) => mudar({ vagas: vagas.includes(id) ? vagas.map(x => (x === id ? null : x)) : vagas.map((x, k) => (k === vagas.indexOf(null) ? id : x)) })
  const cor = (id: string) => `var(--serie-${vagas.indexOf(id) + 1})`
  const cheio = !vagas.includes(null)
  const [valor, cdi] = [lerNumero(campos.valor), lerNumero(campos.cdi)]
  const problema = !(valor > 0 && valor <= 1e9) ? 'Informe quanto dinheiro comparar.'
    : vagas.includes('cdi') && !(cdi > 0 && cdi <= 300) ? 'O percentual do CDI vai de 1 a 300.'
      : campos.periodo === 'data' && !dataServe ? `Escolha uma data entre ${dataCheia(maisAntiga)} e ontem.`
        : vagas.every(v => v === null) ? 'Escolha o que comparar.' : null
  const escolhidas = vagas.flatMap(id => todas.find(o => o.id === id) ?? [])
    .map(o => (o.id === 'cdi' && cdi !== 100 && cdi > 0 ? { ...o, nome: `${decimal(cdi)}% do CDI`, niveis: comPercentual(o.niveis, cdi) } : o))

  const lista = (titulo: string, opcoes: LinhaDoComparativo[]) => (
    <fieldset className="a-comparar">
      <legend>{titulo}</legend>
      {opcoes.map(o => {
        const ligado = vagas.includes(o.id)
        return <button key={o.id} type="button" aria-pressed={ligado} disabled={cheio && !ligado} onClick={() => alternar(o.id)}
          style={ligado ? { '--cor': cor(o.id) } as React.CSSProperties : undefined}>{o.nome}</button>
      })}
    </fieldset>
  )

  return (
    <div className="pilha" aria-busy={carregando}>
      {voltar}
      {erro && <p className="aviso" role="alert">{erro}</p>}
      <div className="grade-calculadora">
        <Cartao titulo="O que comparar" acao={<button className="excluir" onClick={() => setCampos(EXEMPLO)}>Recomeçar</button>}>
          <div className="campos">
            <CampoNumero rotulo="Se eu tivesse colocado" valor={campos.valor} aoMudar={v => mudar({ valor: v })} sufixo="R$" />
            {vagas.includes('cdi') && <CampoNumero rotulo="CDI rendendo" valor={campos.cdi} aoMudar={v => mudar({ cdi: v })} sufixo="% do CDI" />}
            <div className="largo"><Abas<Periodo> rotulo="Há quanto tempo" valor={campos.periodo} aoMudar={p => mudar({ periodo: p, data: campos.data || umAno })} opcoes={PERIODOS} /></div>
            {campos.periodo === 'data' && <label className="largo">Desde<input type="date" value={campos.data} min={maisAntiga} max={hoje} onChange={e => mudar({ data: e.target.value })} /></label>}
          </div>
          {dados.investimentos.length > 0 ? lista('Meus investimentos', dados.investimentos) : <p className="suave">Nenhum investimento seu tem preço para comparar agora.</p>}
          {lista('Índices', dados.indices)}
          {cheio && <p className="suave">Máximo de {CORES}. Desmarque um para marcar outro.</p>}
          {dados.semDados.length > 0 && <p className="suave">Sem dados para comparar: {dados.semDados.join(', ')}.</p>}
        </Cartao>
        {problema ? <section className="cartao"><p className="aviso" role="alert">{problema}</p></section>
          : <Resultado dados={dados} escolhidas={escolhidas} valor={valor} cor={cor} contra={campos.contra} mudarContra={contra => mudar({ contra })} />}
      </div>
    </div>
  )
}

const comArtigo = (i: { id: string; nome: string }) => (/^\d/.test(i.nome) ? i.nome : `${i.id === 'selic' ? 'a' : 'o'} ${i.nome}`)

function Resultado({ dados, escolhidas, valor, cor, contra, mudarContra }: { dados: Dados; escolhidas: LinhaDoComparativo[]; valor: number; cor: (id: string) => string; contra: string; mudarContra: (id: string) => void }) {
  const r = compararDesde(dados.datas, escolhidas, valor)
  const meu = (id: string) => dados.investimentos.some(i => i.id === id)
  const indices = r.linhas.filter(l => !meu(l.id))
  const meus = r.linhas.filter(l => meu(l.id))
  const base = indices.find(l => l.id === contra) ?? indices[0]
  const ganharam = base ? meus.filter(l => l.final > base.final).length : 0
  const fim = dados.datas.at(-1)!
  return (
    <section className="cartao" aria-label="Resultado">
      <div className="controles">
        <h2>{preco(valor)} desde {dataCheia(r.datas[0])}</h2>
        {indices.length > 1 && <label className="contra-qual">Comparar com <select value={base!.id} onChange={e => mudarContra(e.target.value)}>{indices.map(l => <option key={l.id} value={l.id}>{l.nome}</option>)}</select></label>}
      </div>
      {r.linhas.length === 0 ? <p className="suave">Ainda não há dias suficientes para comparar os escolhidos.</p> : <>
        {base && meus.length > 0 && <p><b>{ganharam} de {meus.length}</b> {meus.length === 1 ? 'investimento seu rendeu' : 'investimentos seus renderam'} mais que {comArtigo(base)}.</p>}
        <div className="rolar">
          <table className="tabela" aria-label="Quanto cada um teria virado">
            <thead><tr><th scope="col">Onde</th><th scope="col">Teria virado</th>{base && <th scope="col">Contra {base.nome}</th>}</tr></thead>
            <tbody>{r.linhas.map(l => (
              <tr key={l.id}>
                <th scope="row"><span className="com-cor" style={{ '--cor': cor(l.id) } as React.CSSProperties}><span>{l.nome}{l.id === 'ipca' && l.ate < fim && <small>até {dataCheia(l.ate)}</small>}</span></span></th>
                <td><b>{preco(l.final)}</b><small><Variacao n={l.ganho}>{pct(l.pct)}</Variacao></small></td>
                {base && <td>{l === base ? <span className="suave">–</span> : <Variacao n={l.final - base.final}>{precoComSinal(l.final - base.final)}</Variacao>}</td>}
              </tr>
            ))}</tbody>
          </table>
        </div>
        <GraficoComparacao datas={r.datas} linhas={r.linhas.map(l => ({ id: l.id, nome: l.nome, cor: cor(l.id), valores: l.reais.map(n => (n === null ? null : (n / valor - 1) * 100)) }))} descricao="Quanto cada um rendeu desde o começo." />
      </>}
      {r.seguraram.length > 0 && <p className="suave">{r.seguraram.join(' e ')} só {r.seguraram.length === 1 ? 'tem' : 'têm'} dados desde {dataCheia(r.datas[0])}. Para ser justo, todos começam nesse dia.</p>}
      {r.semDado.length > 0 && <p className="suave">Fora da conta, sem nada divulgado no período: {r.semDado.join(', ')}.</p>}
      <p className="suave">Simulação com um depósito só, no primeiro dia, e os rendimentos reinvestidos. Não é o que você ganhou de verdade: isso está em Ativos. Sem imposto nem taxas, e rendimento passado não garante o futuro.</p>
    </section>
  )
}
