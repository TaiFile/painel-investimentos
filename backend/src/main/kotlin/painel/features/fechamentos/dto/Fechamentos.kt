package painel.features.fechamentos.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.DecimalMax
import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.PastOrPresent
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size
import painel.common.Dinheiro
import painel.common.EmMaiusculas
import painel.common.Ticker
import tools.jackson.databind.annotation.JsonDeserialize
import java.time.LocalDate

data class Destaque(@field:Size(max = 80) val titulo: String, @field:Size(max = 400) val texto: String)
data class FonteDoResumo(
    @field:Size(max = 120) val titulo: String,
    @field:Pattern(regexp = "^https?://\\S+$", message = "Use um endereço que comece com https://.") val url: String,
)
/** O que mexeu com a carteira, em linguagem simples. Escrito pelo Claude. */
data class Resumo(
    @field:Size(max = 6) val destaques: List<@Valid Destaque>,
    @field:Size(max = 6) val fiqueDeOlho: List<@Size(max = 300) String> = emptyList(),
    @field:Size(max = 20) val fontes: List<@Valid FonteDoResumo> = emptyList(),
)

data class NovaCotacao(
    @field:Ticker @param:JsonDeserialize(using = EmMaiusculas::class) val ticker: String,
    @field:Dinheiro val preco: Double,
    @field:Dinheiro val precoAnterior: Double? = null,
)
data class NovoFechamento(
    @field:PastOrPresent(message = "A data não pode estar no futuro.") val data: LocalDate,
    @field:Size(min = 1, max = 200) val cotacoes: List<@Valid NovaCotacao>,
    @field:DecimalMin("-50") @field:DecimalMax("50") val ibovespaPct: Double? = null,
    @field:Valid val resumo: Resumo? = null,
)
