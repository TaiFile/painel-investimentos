package painel.features.gastos.dto

import com.fasterxml.jackson.annotation.JsonValue
import jakarta.validation.constraints.DecimalMax
import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.Size
import java.time.LocalDate

enum class Categoria(@get:JsonValue val texto: String) {
    MERCADO("Mercado"), RESTAURANTES("Restaurantes"), DELIVERY("Delivery"), TRANSPORTE("Transporte"), CASA("Casa e contas"), COMPRAS("Compras"),
    DIGITAIS("Assinaturas e apps"), SAUDE("Saúde e bem-estar"), LAZER("Lazer"), VIAGEM("Viagem"), EDUCACAO("Educação"), PESSOAS("Pix para pessoas"),
    SERVICOS("Serviços"), TAXAS("Taxas e empréstimos"), OUTROS("Outros");

    companion object { fun de(texto: String) = entries.find { it.texto == texto } }
}
enum class TipoMovimento(@get:JsonValue val texto: String) { ENTRADA("entrada"), GASTO("gasto"), GUARDADO("guardado") }

/** [guardou]: o que foi para cofrinhos e investimentos. [sobrou]: o que entrou menos o que foi gasto. */
data class ResumoDoMes(val mes: String, val entrou: Double, val gastou: Double, val guardou: Double, val sobrou: Double)
data class GastoPorCategoria(
    val categoria: Categoria, val valor: Double, val vezes: Int,
    /** No mês anterior. No mês atual, só até o mesmo dia. */
    val antes: Double,
    val limite: Double?,
)
/** O gasto somado até cada dia, a partir do dia 1. */
data class Ritmo(val atual: List<Double>, val anterior: List<Double>)
data class ContaFixa(val descricao: String, val categoria: Categoria, val valor: Double, val dia: Int, val ultima: LocalDate)
data class CartaoDeCredito(val instituicao: String, val usado: Double, val limite: Double?, val vencimento: LocalDate?)
/** Num estorno ou numa devolução, [valor] é negativo. */
data class Movimento(val id: String, val data: LocalDate, val descricao: String, val tipo: TipoMovimento, val valor: Double, val categoria: Categoria?, val cartao: Boolean)

data class Gastos(
    /** false sem as chaves da Pluggy no .env. */
    val ligado: Boolean,
    val instituicoes: List<String>,
    /** Os últimos 12, do mais antigo ao atual. Vazio sem nenhum lançamento. */
    val meses: List<ResumoDoMes>,
    val mes: ResumoDoMes?,
    val categorias: List<GastoPorCategoria>,
    val ritmo: Ritmo,
    val fixas: List<ContaFixa>,
    val cartoes: List<CartaoDeCredito>,
    val movimentos: List<Movimento>,
    val opcoes: List<Categoria>,
)

data class EscolhaDeCategoria(@field:Size(min = 1, max = 200) val lancamento: String, @field:Size(max = 40) val categoria: String)
/** Sem [valor], tira o limite. */
data class NovoLimite(@field:Size(max = 40) val categoria: String, @field:DecimalMin("0.01") @field:DecimalMax("100000000") val valor: Double?)
