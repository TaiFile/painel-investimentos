package painel.features.evolucao.dto

import java.time.LocalDate

/** [valor] em reais. [pct] é sobre o que valia antes mais o que foi comprado no período. */
data class Ganho(val valor: Double, val pct: Double)
data class GanhoNoDia(val data: LocalDate, val ganho: Ganho)
data class GanhoNoMes(val mes: String, val ganho: Ganho)
data class ResumoDeGanhos(val dia: Ganho, val mes: Ganho, val ano: Ganho, val total: Ganho)
/** [desde]: a primeira compra. [recebido]: os rendimentos que caíram na conta. */
data class GanhosDoAtivo(val ticker: String, val resumo: ResumoDeGanhos, val desde: LocalDate, val recebido: Double, val dias: List<GanhoNoDia>)

data class Ganhos(
    /** O último dia com preço, que pode não ser hoje. */
    val dia: LocalDate,
    val desde: LocalDate,
    /** Quanto custou o que a pessoa ainda tem. */
    val colocado: Double,
    val vale: Double,
    val resumo: ResumoDeGanhos,
    val dias: List<GanhoNoDia>,
    val meses: List<GanhoNoMes>,
    val porAtivo: List<GanhosDoAtivo>,
)
/** [ganhos] é null sem compras ou sem preço desde a primeira. [semPreco]: ativos que ficaram fora da conta. */
data class RespostaGanhos(val ganhos: Ganhos?, val semPreco: List<String>)
