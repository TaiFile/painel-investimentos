package painel.features.indices.dto

import java.time.LocalDate

data class Indice(
    val id: String, val nome: String, val detalhe: String, val unidade: String, val grupo: String,
    val atual: Double?, val data: LocalDate, val antigo: Boolean, val valores: List<Double?>, val variacaoPct: Double, val desde: LocalDate?,
)
data class Indices(val periodo: String, val datas: List<LocalDate>, val indices: List<Indice>, val falhas: List<String>)
data class Taxas(val selic: Double?, val cdi: Double?, val ipca12m: Double?)
