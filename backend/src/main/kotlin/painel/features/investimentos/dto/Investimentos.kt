package painel.features.investimentos.dto

import com.fasterxml.jackson.annotation.JsonValue
import jakarta.validation.constraints.Size

enum class Grupo(@get:JsonValue val texto: String) { BOLSA("bolsa"), RENDA_FIXA("renda fixa") }

/** [valor]: null sem preço ou quando a pessoa já vendeu tudo. */
data class Investimento(val id: String, val grupo: Grupo, val nome: String, val detalhe: String, val valor: Double?, val ligado: Boolean)
data class EscolhaDeInvestimento(@field:Size(min = 1, max = 200) val id: String, val ligado: Boolean)
