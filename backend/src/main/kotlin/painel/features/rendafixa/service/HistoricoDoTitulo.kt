package painel.features.rendafixa.service

import painel.common.paraReais
import painel.features.indices.dto.Ponto
import painel.features.indices.service.nivelEm
import painel.features.rendafixa.dto.TipoLancamento
import painel.features.rendafixa.repository.LinhaLancamento
import java.time.LocalDate

/** Em reais. [base]: quanto havia antes mais o que entrou. [ganho]: quanto isso rendeu. */
data class Rendeu(val base: Double, val ganho: Double)

/** A quantidade de cada dia é a de hoje, desfazendo as compras e vendas de lá para cá. [precos]: o de uma unidade. */
class HistoricoDoTitulo(private val quantidade: Double, private val lancamentos: List<LinhaLancamento>, private val precos: List<Ponto>) {
    fun quantidadeEm(data: LocalDate) = (quantidade - lancamentos.filter { it.data > data }.sumOf {
        when (it.tipo) { TipoLancamento.DEPOSITO -> it.quantidade ?: 0.0; TipoLancamento.RETIRADA -> -(it.quantidade ?: 0.0); TipoLancamento.RENDIMENTO -> 0.0 }
    }).let { if (it < RESTO) 0.0 else it }

    /** Do fim do dia [antes] ao fim do dia [ate]. */
    fun entre(antes: LocalDate, ate: LocalDate): Rendeu {
        val preco = precos.nivelEm(ate) ?: return Rendeu(0.0, 0.0)
        val havia = quantidadeEm(antes)
        // Sem o preço de antes, o dia não conta para nenhum lado.
        val valia = if (havia == 0.0) 0.0 else havia * (precos.nivelEm(antes) ?: return Rendeu(0.0, 0.0))
        val movimentos = lancamentos.filter { it.data > antes && it.data <= ate }.groupBy { it.tipo }
        // Uma transferência pode vir sem valor: vale o preço do dia.
        fun soma(tipo: TipoLancamento) = movimentos[tipo].orEmpty().sumOf { if (it.centavos > 0) paraReais(it.centavos) else (it.quantidade ?: 0.0) * preco }
        val base = valia + soma(TipoLancamento.DEPOSITO)
        return Rendeu(base, quantidadeEm(ate) * preco + soma(TipoLancamento.RETIRADA) + soma(TipoLancamento.RENDIMENTO) - base)
    }

    private companion object { const val RESTO = 1e-6 } // sobra de conta com frações
}
