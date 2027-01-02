package painel.features.evolucao.dto

import java.time.LocalDate

/** Em reais, um valor para cada data. */
data class Evolucao(
    val datas: List<LocalDate>,
    /** Quanto os ativos valiam. */
    val valor: List<Double>,
    /** Quanto custou o que a pessoa tinha naquele dia. */
    val colocado: List<Double>,
    /** O mesmo dinheiro, nos mesmos dias, no índice pedido. null sem pedido ou sem dados desde o começo. */
    val comparado: List<Double>?,
    /** Ativos sem preço na internet, que ficaram fora das três linhas. */
    val semPreco: List<String>,
)

/** [pct]: quanto rendeu no mês, contando rendimentos. O mês atual vai até o último preço. */
data class RendimentoNoMes(val mes: String, val pct: Double)

data class PrecosDoAtivo(
    val datas: List<LocalDate>, val precos: List<Double>,
    val maxima12m: Double, val minima12m: Double,
    val meses: List<RendimentoNoMes>,
)
/** null quando a fonte não respondeu e nunca respondeu antes. */
data class RespostaPrecos(val precos: PrecosDoAtivo?)
