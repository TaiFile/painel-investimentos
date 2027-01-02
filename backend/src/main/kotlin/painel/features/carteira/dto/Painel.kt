package painel.features.carteira.dto

import painel.common.Classe
import painel.features.fechamentos.dto.Resumo
import java.time.LocalDate

data class Posicao(
    val ticker: String,
    val nome: String,
    val classe: Classe,
    val quantidade: Double,
    val custo: Double,
    val precoMedio: Double,
    /** null quando ainda não há nenhum preço gravado. */
    val preco: Double?,
    val dataPreco: LocalDate?,
    /** true quando o preço é de um dia anterior ao mostrado. */
    val precoAntigo: Boolean,
    val valor: Double?,
    val diaValor: Double?,
    val diaPct: Double?,
    val resultado: Double?,
    val resultadoPct: Double?,
)

data class PontoHistorico(
    val data: LocalDate,
    val valor: Double,
    val investido: Double,
    /** Variação só pelos preços do dia. Compras e vendas não entram. */
    val diaPct: Double?,
    val ibovespaPct: Double?,
)

data class Painel(
    val data: LocalDate?,
    val datas: List<LocalDate>,
    val valor: Double,
    val investido: Double,
    val resultado: Double,
    val resultadoPct: Double,
    val diaValor: Double?,
    val diaPct: Double?,
    val ibovespaPct: Double?,
    /** Ativos em carteira que ficaram fora de algum total por falta de preço do dia. */
    val semPrecoDoDia: List<String>,
    val lucroRealizado: Double,
    val proventos: Double,
    val posicoes: List<Posicao>,
    val resumo: Resumo?,
    val historico: List<PontoHistorico>,
    /** Ativos que a pessoa desligou nas configurações. Não entram em nada acima. */
    val desligados: List<String>,
)
