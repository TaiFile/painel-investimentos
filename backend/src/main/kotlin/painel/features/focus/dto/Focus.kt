package painel.features.focus.dto

/** Mediana do mercado para o fim de cada ano, em %. */
data class ProjecaoAnual(val ano: Int, val valor: Double)
data class Focus(val data: String, val selic: List<ProjecaoAnual>, val ipca: List<ProjecaoAnual>, val antigo: Boolean)
