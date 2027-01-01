package painel.features.indices.service

import org.springframework.stereotype.Service
import painel.common.emParalelo
import painel.features.ativos.service.AtivosService
import painel.features.indices.dto.Indice
import painel.features.indices.dto.Indices
import painel.features.indices.dto.Ponto
import painel.features.indices.dto.Taxas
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
class Serie(
    val id: String, val nome: String,
    /** O que é, para quem nunca ouviu falar. Nos ativos da carteira, o nome completo. */
    val detalhe: String,
    val unidade: String,
    /** O que o número atual mede, como "ao ano" ou "por grama". */
    val medida: String,
    val grupo: String, val carregar: () -> List<Ponto>,
)

@Service
class IndicesService(private val fontes: Fontes, private val ativos: AtivosService, private val relogio: Clock) {
    private val hoje get() = LocalDate.now(relogio)
    // O Banco Central só entrega 10 anos por vez nas séries diárias.
    private val dezAnos get() = hoje.minusMonths(120).plusDays(1)

    private val selic = Serie("selic", "Selic", "O juro básico do Brasil, definido pelo Banco Central. Serve de base para os outros juros e para a renda fixa.",
        "pct", "ao ano", "mercado") { acumularPorDia(sgs(11, dezAnos)) }
    val cdi = Serie("cdi", "CDI", "O juro dos empréstimos entre bancos. Anda junto com a Selic e é a referência de CDBs, LCIs e fundos.",
        "pct", "ao ano", "mercado") { acumularPorDia(sgs(12, dezAnos)) }
    private val ipca = Serie("ipca", "IPCA", "A inflação oficial, medida pelo IBGE. Um investimento só ganha de verdade o que passar dela.",
        "pct", "em 12 meses", "mercado") { acumularPorMes(sgs(433, hoje.minusMonths(122))) }
    val ibovespa = yahoo("ibovespa", "Ibovespa", "As ações mais negociadas da bolsa brasileira. Quando dizem que a bolsa subiu, é dele que estão falando.", "^BVSP", "pontos", unidade = "pontos")

    private val mercado = listOf(
        selic, cdi, ipca, ibovespa,
        yahoo("ibrx100", "IBrX 100", "As 100 ações mais negociadas da bolsa brasileira. O preço é o do BRAX11, fundo que segue o índice.", "BRAX11.SA", "cota do BRAX11"),
        yahoo("ifix", "IFIX", "Os principais fundos imobiliários da bolsa. O preço é o do XFIX11, fundo que segue uma versão do índice com os mais negociados.", "XFIX11.SA", "cota do XFIX11"),
        yahoo("sp500", "S&P 500", "As 500 maiores empresas dos Estados Unidos. O preço é o do IVVB11, fundo que segue o índice em reais. Por isso o dólar também conta.", "IVVB11.SA", "cota do IVVB11"),
        yahoo("dolar", "Dólar", "Quantos reais custa um dólar no câmbio comercial. O de turismo é mais caro.", "BRL=X", "em reais"),
        yahoo("euro", "Euro", "Quantos reais custa um euro no câmbio comercial. O de turismo é mais caro.", "EURBRL=X", "em reais"),
        Serie("bitcoin", "Bitcoin", "A maior criptomoeda, negociada todos os dias, a qualquer hora. Costuma variar muito mais que a bolsa.", "reais", "em reais", "mercado", ::bitcoin),
        Serie("ouro", "Ouro", "O preço em Nova York convertido para reais. O dólar também mexe nele.", "reais", "por grama", "mercado", ::ouro),
    )

    /** Vem do banco, para a lista de ativos da pessoa nunca ficar escrita no código. */
    fun doAtivo(ticker: String, nome: String = ticker) = yahoo(ticker, ticker, nome, "$ticker.SA", "em reais", grupo = "carteira")

    /** O preço que aparecia na tela em cada dia. O de [doAtivo] é menor no passado, porque desconta os rendimentos pagos. */
    fun semAjuste(ticker: String) = Serie("preco:$ticker", ticker, ticker, "reais", "em reais", "carteira") { precos("$ticker.SA", ajustados = false) }

    fun doMercado(id: String) = mercado.find { it.id == id }

    /** [agora] ignora a validade do cache. */
    fun pontos(serie: Serie, agora: Boolean = false): Guardado<List<Ponto>>? =
        fontes.comCache("indice:${serie.id}", if (agora) Duration.ZERO else Duration.ofHours(3)) { serie.carregar() }

    /** De 4 em 4, para não disparar dezenas de pedidos de uma vez. */
    fun pontos(series: List<Serie>, agora: Boolean = false) = series.chunked(4).flatMap { grupo -> grupo.emParalelo { pontos(it, agora) } }

    fun listar(periodo: Periodo): Indices {
        val datas = datasDoPeriodo(hoje, periodo)
        val todas = mercado + ativos.emCarteira().map { doAtivo(it.ticker, it.nome) }
        val (meta, taxaCdi) = listOf(::metaSelic, ::cdiAoAno).emParalelo { it(false) }
        val indices = todas.zip(pontos(todas)).mapNotNull { (s, g) ->
            val r = g?.let { rendimentoNoPeriodo(it.dados, datas) } ?: return@mapNotNull null
            val atual = when (s) { selic -> meta?.dados; cdi -> taxaCdi?.dados; ipca -> ultimos12Meses(g.dados); else -> g.dados.last().nivel }
            Indice(
                s.id, s.nome, s.detalhe, s.unidade, s.medida, s.grupo, atual, g.dados.last().data, g.antigo, r.valores,
                variacaoPct = r.variacaoPct.takeIf { g.dados.last().data > datas.first() },
                desde = r.desde,
                ultimaPct = if (s == selic || s == cdi) null else g.dados.ultimaVariacao(),
                taxas = when (s) { selic, cdi -> g.dados.taxasEm(datas, vezesNoAno = 252); ipca -> g.dados.taxasEm(datas, vezesNoAno = 1); else -> null },
            )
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

    private fun yahoo(id: String, nome: String, detalhe: String, codigo: String, medida: String, unidade: String = "reais", grupo: String = "mercado") =
        Serie(id, nome, detalhe, unidade, medida, grupo) { precos(codigo) }

    private fun precos(codigo: String, ajustados: Boolean = true) =
        lerYahoo(fontes.baixar("https://query1.finance.yahoo.com/v8/finance/chart/${URLEncoder.encode(codigo, Charsets.UTF_8)}?range=10y&interval=1d"), ajustados)

    private fun ouro(): List<Ponto> {
        val (oncas, dolar) = listOf("GC=F", "BRL=X").emParalelo { precos(it) }
        return ouroPorGrama(oncas, dolar)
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
