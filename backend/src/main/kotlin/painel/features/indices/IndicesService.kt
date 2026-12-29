package painel.features.indices

import org.springframework.stereotype.Service
import painel.common.emParalelo
import painel.features.ativos.AtivosService
import painel.infrastructure.Fontes
import painel.infrastructure.Guardado
import java.net.URLEncoder
import java.time.Clock
import java.time.Duration
import java.time.LocalDate
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import kotlin.math.pow

/** Uma série de preços ou de taxa acumulada, com o jeito de buscá-la. */
class Serie(val id: String, val nome: String, val detalhe: String, val unidade: String, val grupo: String, val carregar: () -> List<Ponto>)

data class Indice(
    val id: String, val nome: String, val detalhe: String, val unidade: String, val grupo: String,
    val atual: Double?, val data: LocalDate, val antigo: Boolean, val valores: List<Double?>, val variacaoPct: Double, val desde: LocalDate?,
)
data class Indices(val periodo: String, val datas: List<LocalDate>, val indices: List<Indice>, val falhas: List<String>)
data class Taxas(val selic: Double?, val cdi: Double?, val ipca12m: Double?)

@Service
class IndicesService(private val fontes: Fontes, private val ativos: AtivosService, private val relogio: Clock) {
    private val hoje get() = LocalDate.now(relogio)
    // O Banco Central só entrega 10 anos por vez nas séries diárias.
    private val dezAnos get() = hoje.minusMonths(120).plusDays(1)

    private val selic = Serie("selic", "Selic", "Juro básico, ao ano", "pct", "mercado") { acumularPorDia(sgs(11, dezAnos)) }
    private val ipca = Serie("ipca", "IPCA", "Inflação em 12 meses", "pct", "mercado") { acumularPorMes(sgs(433, hoje.minusMonths(122))) }
    val ibovespa = yahoo("ibovespa", "Ibovespa", "Principais ações do Brasil", "^BVSP", unidade = "pontos")
    /** Fica fora da lista de índices, porque anda junto com a Selic. */
    val cdi = Serie("cdi", "CDI", "Juro entre bancos", "pct", "mercado") { acumularPorDia(sgs(12, dezAnos)) }

    private val mercado = listOf(
        selic, ipca, ibovespa,
        yahoo("ibrx100", "IBrX 100", "Pelo ETF BRAX11, que segue o índice", "BRAX11.SA"),
        Serie("bitcoin", "Bitcoin", "Em reais", "reais", "mercado", ::bitcoin),
        yahoo("dolar", "Dólar", "Comercial, em reais", "BRL=X"),
        yahoo("sp500", "S&P 500", "EUA em reais, pelo ETF IVVB11", "IVVB11.SA"),
    )

    /** Vem do banco, para a lista de ativos da pessoa nunca ficar escrita no código. */
    fun doAtivo(ticker: String, nome: String = ticker) = yahoo(ticker, ticker, nome, "$ticker.SA", grupo = "carteira")

    fun pontos(serie: Serie): Guardado<List<Ponto>>? = fontes.comCache("indice:${serie.id}", Duration.ofHours(3)) { serie.carregar() }

    /** De 4 em 4, para não disparar dezenas de pedidos de uma vez. */
    fun pontos(series: List<Serie>) = series.chunked(4).flatMap { grupo -> grupo.emParalelo(::pontos) }

    fun listar(periodo: Periodo): Indices {
        val datas = datasDoPeriodo(hoje, periodo)
        val todas = mercado + ativos.emCarteira().map { doAtivo(it.ticker, it.nome) }
        val meta = metaSelic()
        val indices = todas.zip(pontos(todas)).mapNotNull { (s, g) ->
            val r = g?.let { rendimentoNoPeriodo(it.dados, datas) } ?: return@mapNotNull null
            val atual = when (s) { selic -> meta?.dados; ipca -> ultimos12Meses(g.dados); else -> g.dados.last().nivel }
            Indice(s.id, s.nome, s.detalhe, s.unidade, s.grupo, atual, g.dados.last().data, g.antigo, r.valores, r.variacaoPct, r.desde)
        }
        val achados = indices.map { it.id }.toSet()
        return Indices(periodo.codigo, datas, indices, todas.filter { it.id !in achados }.map { it.nome })
    }

    /** Referências de hoje, em % ao ano, para as calculadoras. [agora] ignora a validade do cache. */
    fun taxas(agora: Boolean = false): Taxas {
        val (selic, cdi) = listOf(::metaSelic, ::cdiAoAno).emParalelo { it(agora) }
        return Taxas(selic?.dados, cdi?.dados, pontos(ipca)?.let { ultimos12Meses(it.dados) })
    }

    private fun validade(agora: Boolean) = if (agora) Duration.ZERO else Duration.ofHours(6)
    // A série da meta já traz dias futuros; por isso o limite em hoje.
    private fun metaSelic(agora: Boolean = false): Guardado<Double>? =
        fontes.comCache("taxa:selic", validade(agora)) { sgs(432, hoje.minusDays(10)).last().nivel }
    private fun cdiAoAno(agora: Boolean = false): Guardado<Double>? =
        fontes.comCache("taxa:cdi", validade(agora)) { ((1 + sgs(12, hoje.minusDays(15)).last().nivel / 100).pow(252) - 1) * 100 }
    private fun ultimos12Meses(p: List<Ponto>) = if (p.size > 12) (p.last().nivel / p[p.size - 13].nivel - 1) * 100 else null

    private fun sgs(serie: Int, desde: LocalDate) = lerSgs(fontes.baixar(
        "https://api.bcb.gov.br/dados/serie/bcdata.sgs.$serie/dados?formato=json&dataInicial=${desde.format(BR)}&dataFinal=${hoje.format(BR)}"))

    private fun yahoo(id: String, nome: String, detalhe: String, codigo: String, unidade: String = "reais", grupo: String = "mercado") =
        Serie(id, nome, detalhe, unidade, grupo) {
            lerYahoo(fontes.baixar("https://query1.finance.yahoo.com/v8/finance/chart/${URLEncoder.encode(codigo, Charsets.UTF_8)}?range=10y&interval=1d"))
        }

    private fun bitcoin(): List<Ponto> {
        fun segundos(d: LocalDate) = d.atStartOfDay(ZoneOffset.UTC).toEpochSecond()
        val (semanas, dias) = listOf("1w" to hoje.minusMonths(121), "1d" to hoje.minusMonths(13)).emParalelo { (vela, desde) ->
            fontes.baixar("https://api.mercadobitcoin.net/api/v4/candles?symbol=BTC-BRL&resolution=$vela&from=${segundos(desde)}&to=${segundos(hoje.plusDays(1))}")
        }
        return lerMercadoBitcoin(semanas, dias, hoje)
    }

    private companion object { val BR: DateTimeFormatter = DateTimeFormatter.ofPattern("dd/MM/yyyy") }
}
