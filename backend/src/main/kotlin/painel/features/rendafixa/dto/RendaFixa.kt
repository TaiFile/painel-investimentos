package painel.features.rendafixa.dto

import jakarta.validation.constraints.DecimalMax
import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.Size
import java.time.LocalDate

enum class TipoAplicacao(val texto: String) { TITULO("titulo"), CONTA("conta"), COFRINHO("cofrinho") }
enum class TipoLancamento(val texto: String) { DEPOSITO("deposito"), RETIRADA("retirada"), RENDIMENTO("rendimento") }

data class GanhoEmReais(val data: LocalDate, val valor: Double)
/** Em %, sobre o que havia em cada dia. Depósitos e retiradas não mudam. */
data class Percentuais(val dia: Double, val mes: Double, val ano: Double, val total: Double)
data class GanhoMensal(val mes: String, val valor: Double)

data class Aplicacao(
    val id: String, val tipo: String, val instituicao: String, val nome: String, val taxa: String?, val vencimento: LocalDate?,
    val valor: Double,
    /** A data do valor. */
    val em: LocalDate,
    /** O último dia com ganho desta aplicação. O preço do Tesouro sai um dia depois. */
    val dia: LocalDate?,
    val ganhoDia: Double, val ganhoMes: Double, val ganhoAno: Double, val ganhoTotal: Double,
    /** null para o saldo em conta: o banco não informa quanto havia em cada dia. */
    val pct: Percentuais?,
    val dias: List<GanhoEmReais>,
    /** Desde quando os ganhos são contados. */
    val desde: LocalDate,
    /** Só nos cofrinhos, que são calculados. */
    val percentualCdi: Double?,
    val conferidoEm: LocalDate?,
)
data class RendaFixa(
    /** false sem as chaves da Pluggy no .env. */
    val ligada: Boolean,
    val total: Double,
    /** O último dia com algum ganho. null sem nenhum. */
    val dia: LocalDate?,
    val ganhoDia: Double, val ganhoMes: Double,
    val dias: List<GanhoEmReais>, val meses: List<GanhoMensal>,
    val aplicacoes: List<Aplicacao>,
)

data class ValorConferido(
    @field:Size(min = 1, max = 200) val aplicacao: String,
    @field:DecimalMin("0") @field:DecimalMax("100000000") val valor: Double,
    @field:DecimalMin("0") @field:DecimalMax("300") val percentualCdi: Double,
)
