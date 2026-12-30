package painel.features.indices.dto

import com.fasterxml.jackson.annotation.JsonFormat
import com.fasterxml.jackson.annotation.JsonPropertyOrder
import java.time.LocalDate

/** Vai para o JSON como [data, nivel]. */
@JsonFormat(shape = JsonFormat.Shape.ARRAY)
@JsonPropertyOrder("data", "nivel")
data class Ponto(val data: LocalDate, val nivel: Double)
