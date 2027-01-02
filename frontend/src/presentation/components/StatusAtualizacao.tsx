import type { Atualizacoes, Automatica } from '../../domain/modelos.ts'
import { quandoFoi } from '../formatters/formato.ts'
import { Ajuda } from './Ajuda.tsx'

const O_QUE: Record<string, string> = {
  registrar_fechamento: 'preços do dia', registrar_operacao: 'compra ou venda', excluir_operacao: 'exclusão de operação', registrar_provento: 'rendimento',
}
const situacao = (x: Automatica | null) => `${x?.em ? quandoFoi(x.em).texto : 'ainda não atualizados'}.${x?.erro ? ` ${x.erro}` : ''}`

/** Quando os preços foram atualizados e, no "?", os rendimentos e o Claude. Nada aparece enquanto não se sabe. */
export function StatusAtualizacao({ a }: { a: Atualizacoes | null }) {
  if (!a) return null
  const preco = a.precos?.em ? quandoFoi(a.precos.em) : null
  const falhou = [a.precos?.erro && 'preços', a.rendimentos?.erro && 'seus bancos', a.tesouro?.erro && 'Tesouro'].filter(Boolean).join(', ')
  return (
    <div className={`status com-ajuda ${falhou ? 'falhou' : preco?.hoje ? 'hoje' : ''}`}>
      <i aria-hidden="true" />
      <span>{preco ? `Preços atualizados ${preco.texto}` : 'Os preços ainda não foram atualizados'}{falhou && `. Falhou agora: ${falhou}`}</span>
      <Ajuda sobre="atualizado sozinho">
        <b>Preços:</b> {situacao(a.precos)} De hora em hora, em dias úteis, das 10h30 às 18h30.<br />
        <b>Seus bancos:</b> {a.rendimentosLigados ? `${situacao(a.rendimentos)} Ao ligar e de 3 em 3 horas, das 7h às 22h, todos os dias. Compras, vendas, gastos e rendimentos novos entram sozinhos.` : 'desligados. Faltam as chaves da Pluggy no arquivo .env.'}<br />
        {a.tesouro && <><b>Preços do Tesouro:</b> {situacao(a.tesouro)} Saem no dia útil seguinte.<br /></>}
        <b>Claude:</b> {a.claude ? `${quandoFoi(a.claude.em).texto}${O_QUE[a.claude.ferramenta] ? ` (${O_QUE[a.claude.ferramenta]})` : ''}` : 'ainda não gravou nada'}.
      </Ajuda>
    </div>
  )
}
