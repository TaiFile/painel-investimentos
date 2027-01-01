package painel.features.rentabilidade.dto

import java.time.LocalDate

/** Um valor por data em cada lista. A primeira data é o ponto de partida, com tudo em zero. */
data class Rentabilidade(
    val datas: List<LocalDate>,
    /** Em %, desde o começo. Depositar ou resgatar não muda. */
    val carteira: List<Double>,
    val cdi: List<Double>,
    /** Em reais, desde o começo. */
    val ganho: List<Double>,
    /** Quanto tudo isso vale agora. */
    val vale: Double,
)
data class RespostaRentabilidade(
    /** null enquanto não há o que calcular. */
    val rentabilidade: Rentabilidade?,
    val semPreco: List<String>,
)
