package painel.features.comparativo.dto

import java.time.LocalDate

/** Um investimento da pessoa ou um índice. */
data class LinhaDoComparativo(
    val id: String, val nome: String, val detalhe: String,
    /** O último dado. O IPCA sai com atraso. */
    val ate: LocalDate,
    /** Quanto valeria, em cada data, o que valia 1 no primeiro dado. null antes dele e depois do último. */
    val niveis: List<Double?>,
)
data class Comparativo(val datas: List<LocalDate>, val investimentos: List<LinhaDoComparativo>, val indices: List<LinhaDoComparativo>, /** O que não respondeu ou ainda não tem histórico. */ val semDados: List<String>)
