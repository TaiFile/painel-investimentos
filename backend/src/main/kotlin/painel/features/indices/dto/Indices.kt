package painel.features.indices.dto

import java.time.LocalDate

data class Indice(
    val id: String, val nome: String, val detalhe: String, val unidade: String, val medida: String, val grupo: String,
    val atual: Double?, val data: LocalDate, val antigo: Boolean, val valores: List<Double?>,
    /** null quando nada foi divulgado dentro do período, como o IPCA em 1 mês. */
    val variacaoPct: Double?,
    val desde: LocalDate?,
    /** Do penúltimo dado ao último: no dia ou, no IPCA, no mês. null para juros, que não sobem nem caem por dia. */
    val ultimaPct: Double?,
    /** Só para juros e inflação: a taxa em cada data. O gráfico pequeno mostra ela, e não o acumulado. */
    val taxas: List<Double?>?,
)
data class Indices(val periodo: String, val datas: List<LocalDate>, val indices: List<Indice>, val falhas: List<String>)
data class Taxas(val selic: Double?, val cdi: Double?, val ipca12m: Double?)
