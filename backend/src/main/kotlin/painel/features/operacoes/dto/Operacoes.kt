package painel.features.operacoes.dto

import com.fasterxml.jackson.annotation.JsonValue
import jakarta.validation.constraints.DecimalMax
import jakarta.validation.constraints.PastOrPresent
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import painel.common.Classe
import painel.common.Dinheiro
import painel.common.EmMaiusculas
import painel.common.SemEspacos
import painel.common.Ticker
import tools.jackson.databind.annotation.JsonDeserialize
import java.time.LocalDate

enum class TipoOperacao(@get:JsonValue val texto: String) {
    COMPRA("compra"), VENDA("venda");

    companion object { fun de(texto: String) = entries.first { it.texto == texto } }
}

data class NovaOperacao(
    @field:PastOrPresent(message = "A data não pode estar no futuro.") val data: LocalDate,
    @field:Ticker @param:JsonDeserialize(using = EmMaiusculas::class) val ticker: String,
    val tipo: TipoOperacao,
    @field:Positive @field:DecimalMax("1000000000") val quantidade: Double,
    @field:Dinheiro val precoUnitario: Double,
    @field:Size(min = 2, max = 120) @param:JsonDeserialize(using = SemEspacos::class) val nome: String? = null,
    val classe: Classe? = null,
    val permitirRepetida: Boolean = false,
)

data class Operacao(val id: Int, val data: LocalDate, val ticker: String, val tipo: TipoOperacao, val quantidade: Double, val valor: Double, /** Entrou sozinha, a partir da corretora. */ val daCorretora: Boolean = false)
