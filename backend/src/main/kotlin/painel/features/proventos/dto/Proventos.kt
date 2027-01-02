package painel.features.proventos.dto

import com.fasterxml.jackson.annotation.JsonValue
import jakarta.validation.constraints.PastOrPresent
import painel.common.Dinheiro
import painel.common.EmMaiusculas
import painel.common.Ticker
import tools.jackson.databind.annotation.JsonDeserialize
import java.time.LocalDate

enum class TipoProvento(@get:JsonValue val texto: String) {
    RENDIMENTO("Rendimento"), DIVIDENDO("Dividendo"), JCP("Juros sobre capital próprio");

    companion object { fun de(texto: String) = entries.first { it.texto == texto } }
}

data class NovoProvento(
    @field:PastOrPresent(message = "A data não pode estar no futuro.") val data: LocalDate,
    @field:Ticker @param:JsonDeserialize(using = EmMaiusculas::class) val ticker: String,
    val tipo: TipoProvento,
    @field:Dinheiro val valor: Double,
)

data class Provento(val id: Int, val data: LocalDate, val ticker: String, val tipo: TipoProvento, val valor: Double)
