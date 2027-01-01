import { useState } from 'react'
import { useInvestimentos } from '../../application/useMercado.ts'
import type { Acoes } from '../../application/usePainel.ts'
import type { Investimento } from '../../domain/modelos.ts'
import { Cartao } from '../components/Cartao.tsx'
import { useDinheiro } from '../formatters/formato.ts'

const GRUPOS = [{ grupo: 'bolsa', nome: 'Bolsa' }, { grupo: 'renda fixa', nome: 'Renda fixa' }] as const
interface Props { versao: number; nome: string; mudarNome: (nome: string) => void; escolher: Acoes['escolherInvestimento'] }

/** O perfil da pessoa e o que entra nas contas do painel. */
export function Configuracoes({ versao, nome, mudarNome, escolher }: Props) {
  const { dados, erro } = useInvestimentos(versao)
  const { reais } = useDinheiro()
  const [falha, setFalha] = useState<string | null>(null)
  const mudar = (i: Investimento) => escolher(i.id, !i.ligado).then(() => setFalha(null), (e: Error) => setFalha(e.message))
  const soma = (l: Investimento[]) => l.reduce((s, i) => s + (i.valor ?? 0), 0)
  const ligados = dados?.filter(i => i.ligado) ?? []
  return <>
    <Cartao titulo="Seu perfil">
      <div className="campos"><label>Como quer ser chamado<input value={nome} onChange={e => mudarNome(e.target.value)} maxLength={40} autoComplete="given-name" /></label></div>
      <p className="fontes">O nome fica só neste navegador.</p>
    </Cartao>
    <Cartao titulo="Investimentos que entram nas contas" acao={dados && dados.length > 0 && <span className="suave">{reais(soma(ligados))} de {reais(soma(dados))}</span>}>
      <p className="suave">Um investimento desligado sai dos totais, dos gráficos e das listas. Nada é apagado: ao ligar de novo, tudo volta. As compras e vendas dele continuam em Movimentações.</p>
      {(falha ?? erro) && <p className="aviso" role="alert">{falha ?? erro}</p>}
      {!dados ? !erro && <p className="suave" role="status">Buscando seus investimentos…</p>
        : dados.length === 0 ? <p className="suave">Nenhum investimento ainda.</p>
        : GRUPOS.map(({ grupo, nome: titulo }) => {
          const itens = dados.filter(i => i.grupo === grupo)
          return itens.length > 0 && (
            <section key={grupo} className="secao">
              <h3>{titulo}</h3>
              <ul className="escolhas">{itens.map(i => (
                <li key={i.id} className={i.ligado ? '' : 'desligado'}>
                  <label>
                    <span><b>{i.nome}</b><small>{i.detalhe}</small></span>
                    <span className="num">{i.valor === null ? '' : reais(i.valor)}</span>
                    <input type="checkbox" role="switch" checked={i.ligado} onChange={() => mudar(i)} aria-label={`${i.nome}, ${i.detalhe}`} />
                  </label>
                </li>
              ))}</ul>
            </section>
          )
        })}
    </Cartao>
  </>
}
