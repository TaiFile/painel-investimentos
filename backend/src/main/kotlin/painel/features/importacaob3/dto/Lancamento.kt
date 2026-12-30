package painel.features.importacaob3.dto

import painel.common.semZeros
import painel.features.operacoes.dto.TipoOperacao
import painel.features.proventos.dto.TipoProvento
import java.time.LocalDate

sealed interface Lancamento {
    val data: LocalDate
    val ticker: String
    val nome: String
    val centavos: Long
    /** Identifica a linha do extrato. Já está gravada no banco, então o formato não pode mudar. */
    val base: String
}
data class DeOperacao(
    override val data: LocalDate, override val ticker: String, override val nome: String, override val centavos: Long, val quantidade: Double, val tipo: TipoOperacao,
) : Lancamento { override val base = "$data|$ticker|${tipo.texto}|${quantidade.semZeros()}|$centavos" }
data class DeProvento(
    override val data: LocalDate, override val ticker: String, override val nome: String, override val centavos: Long, val quantidade: Double, val tipo: TipoProvento,
) : Lancamento { override val base = "$data|$ticker|${tipo.texto}|${quantidade.semZeros()}|$centavos" }
