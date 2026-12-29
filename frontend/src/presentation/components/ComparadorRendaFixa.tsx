import { useState } from 'react'
import { useTaxas } from '../../application/useMercado.ts'
import { aliquotaRegressiva, compararRendaFixa, diasCorridos, type Imposto, type TipoRendaFixa } from '../../domain/calculadoras.ts'
import { lerNumero } from '../../domain/regras.ts'
import { decimal, preco } from '../formatters/formato.ts'
import { CampoNumero } from './CampoNumero.tsx'
import { Cartao } from './Cartao.tsx'

interface Linha { id: number; nome: string; tipo: TipoRendaFixa; taxa: string; imposto: Imposto }
const EXEMPLOS: Linha[] = [
  { id: 1, nome: 'CDB', tipo: 'cdi', taxa: '110', imposto: 'regressivo' },
  { id: 2, nome: 'LCI ou LCA', tipo: 'cdi', taxa: '92', imposto: 'isento' },
  { id: 3, nome: 'Tesouro IPCA+', tipo: 'ipca', taxa: '7', imposto: 'regressivo' },
]
const SUFIXO = { cdi: '% do CDI', prefixado: '% ao ano', ipca: '% + IPCA' } as const
const MAXIMO = 8

export function ComparadorRendaFixa() {
  const taxas = useTaxas()
  const [valor, setValor] = useState('10.000')
  const [meses, setMeses] = useState('24')
  const [cdiDigitado, setCdi] = useState<string | null>(null)
  const [ipcaDigitado, setIpca] = useState<string | null>(null)
  const [linhas, setLinhas] = useState(EXEMPLOS)
  const cdi = cdiDigitado ?? (taxas?.cdi != null ? decimal(taxas.cdi) : '')
  const ipca = ipcaDigitado ?? (taxas?.ipca12m != null ? decimal(taxas.ipca12m) : '')
  const mudar = (id: number, m: Partial<Linha>) => setLinhas(l => l.map(x => (x.id === id ? { ...x, ...m } : x)))

  const c = { valor: lerNumero(valor), meses: lerNumero(meses), cdi: lerNumero(cdi), ipca: lerNumero(ipca) }
  const investimentos = linhas.map(l => ({ ...l, nome: l.nome.trim() || 'Sem nome', taxa: lerNumero(l.taxa) }))
  const usa = (t: TipoRendaFixa) => linhas.some(l => l.tipo === t)
  const valida = (t: number) => t >= 0 && t <= 100
  const problema =
    !(c.valor > 0 && c.valor <= 1e9) ? 'Informe quanto você quer aplicar.'
      : !(Number.isInteger(c.meses) && c.meses >= 1 && c.meses <= 480) ? 'O prazo vai de 1 a 480 meses, sem casas decimais.'
        : usa('cdi') && !valida(c.cdi) ? 'Informe o CDI esperado para o período.'
          : usa('ipca') && !valida(c.ipca) ? 'Informe o IPCA esperado para o período.'
            : investimentos.find(i => !(i.taxa > 0 && i.taxa <= (i.tipo === 'cdi' ? 500 : 100))) ? 'Confira a taxa de cada investimento.' : null

  const cenario = { ...c, cdi: c.cdi || 0, ipca: c.ipca || 0 }
  const resultado = problema ? [] : compararRendaFixa(investimentos, cenario)
  const maiorGanho = Math.max(...resultado.map(r => r.liquido - c.valor), 0.01)
  const [melhor, segundo] = resultado

  return (
    <div className="pilha">
      <Cartao titulo="Quanto e por quanto tempo">
        <div className="campos quatro">
          <CampoNumero rotulo="Valor aplicado" valor={valor} aoMudar={setValor} sufixo="R$" />
          <CampoNumero rotulo="Prazo" valor={meses} aoMudar={setMeses} sufixo="meses" />
          <CampoNumero rotulo="CDI esperado" valor={cdi} aoMudar={setCdi} sufixo="% ao ano" />
          <CampoNumero rotulo="IPCA esperado" valor={ipca} aoMudar={setIpca} sufixo="% ao ano" />
        </div>
        <p className="suave">{taxas?.cdi != null ? 'CDI e IPCA vêm preenchidos com os de hoje. ' : ''}Mude para testar juros maiores ou menores no futuro.</p>
      </Cartao>

      <Cartao titulo="Investimentos" acao={<button className="botao discreto" disabled={linhas.length >= MAXIMO}
        onClick={() => setLinhas(l => [...l, { id: Math.max(0, ...l.map(x => x.id)) + 1, nome: `Investimento ${l.length + 1}`, tipo: 'prefixado', taxa: '13', imposto: 'regressivo' }])}>Adicionar</button>}>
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
          {segundo && <p>{melhor.liquido - segundo.liquido < 0.01 ? <>{melhor.nome} e {segundo.nome} rendem o mesmo.</> : <><b>{melhor.nome}</b> rende {preco(melhor.liquido - segundo.liquido)} a mais que {segundo.nome}, já sem o imposto.</>}</p>}
          <ol className="ranking" aria-label="Resultado da comparação">
            {resultado.map(r => (
              <li key={r.id}>
                <div><b>{r.nome}</b><b className="num">{preco(r.liquido)}</b></div>
                <span className="trilho-ganho"><i style={{ width: `${Math.max(1, ((r.liquido - c.valor) / maiorGanho) * 100)}%` }} /></span>
                <small>Rende {preco(r.liquido - c.valor)} líquidos, ou {decimal(r.liquidoAoAno)}% ao ano. {r.aliquota ? `Imposto de ${decimal(r.aliquota, 1)}%: ${preco(r.ir)}.` : 'Sem imposto.'}
                  {r.imposto !== 'regressivo' && r.equivaleCdi !== null && <> Empata com um CDB de {decimal(r.equivaleCdi, 0)}% do CDI.</>}</small>
              </li>
            ))}
          </ol>
          <p className="suave">Conta para quem fica até o fim ({diasCorridos(c.meses)} dias; no regressivo, IR de {decimal(aliquotaRegressiva(diasCorridos(c.meses)), 1)}%). Não inclui a taxa de custódia do Tesouro nem o risco de cada emissor.</p>
        </>}
      </Cartao>
    </div>
  )
}
