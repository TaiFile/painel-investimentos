package painel.features.meudia.dto

import com.fasterxml.jackson.annotation.JsonValue
import java.time.LocalDate

data class AtivoNoDia(val ticker: String, val variacaoPct: Double, val variacao: Double)
enum class TipoDePonto(@get:JsonValue val texto: String) { QUEDA_NO_MES("queda-no-mes"), ALTA_NO_MES("alta-no-mes"), LONGE_DA_MAXIMA("longe-da-maxima"), CONCENTRACAO("concentracao") }
/** Um fato que merece o olhar da pessoa. Não diz o que fazer. */
data class PontoDeAtencao(val ticker: String, val tipo: TipoDePonto, val pct: Double)

data class MeuDia(
    val data: LocalDate?,
    val variacao: Double?,
    val variacaoPct: Double?,
    val ibovespaPct: Double?,
    /** Do que mais mexeu, em reais, ao que menos mexeu. */
    val ativos: List<AtivoNoDia>,
    val pontos: List<PontoDeAtencao>,
    /** Ativos sem preço nesse dia, que ficaram fora da conta. */
    val semPreco: List<String>,
)
