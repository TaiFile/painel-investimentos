package painel.features.comparacao.dto

import java.time.LocalDate

/** Ganhos em reais, antes de impostos. A carteira soma valorização, lucro de vendas e rendimentos recebidos. */
data class Comparacao(val data: LocalDate, val desde: LocalDate, val carteira: Double, val cdi: Double?, val ibovespa: Double?)
data class RespostaComparacao(val comparacao: Comparacao?)
