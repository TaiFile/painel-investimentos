package painel.apoio

import painel.infrastructure.Internet
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.util.concurrent.CopyOnWriteArrayList

private val BR = DateTimeFormatter.ofPattern("dd/MM/yyyy")
// Como no painel: em UTC, à noite já seria amanhã.
private fun hoje() = LocalDate.now(ZoneId.of("America/Sao_Paulo"))
private fun LocalDate.segundos() = atStartOfDay(ZoneOffset.UTC).toEpochSecond()

/** Mesmo formato das respostas reais, com valores inventados. O último preço é o de [fim]. */
fun yahoo(vararg precos: Double?, fim: Instant = Instant.now()): String {
    val tempos = precos.indices.map { (fim - Duration.ofDays((precos.size - 1 - it).toLong())).epochSecond }
    return """{"chart":{"result":[{"meta":{"gmtoffset":-10800},"timestamp":$tempos,
        "indicators":{"quote":[{"close":${precos.toList()}}],"adjclose":[{"adjclose":${precos.toList()}}]}}],"error":null}}"""
}
const val YAHOO_VAZIO = """{"chart":{"result":null,"error":{"code":"Not Found","description":"No data found"}}}"""

data class ItemFalso(val titulo: String, val link: String, val categorias: List<String> = emptyList(), val quando: Instant = Instant.now() - Duration.ofHours(1))

fun rss(vararg itens: ItemFalso) = """<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>Site</title><link>https://x</link>${itens.joinToString("") { i -> """
<item><title>${i.titulo}</title><link>${i.link}</link><dc:creator><![CDATA[Fulano]]></dc:creator>
<pubDate>${DateTimeFormatter.RFC_1123_DATE_TIME.format(i.quando.atZone(ZoneOffset.UTC))}</pubDate>
${i.categorias.joinToString("") { "<category><![CDATA[$it]]></category>" }}
<description><![CDATA[<p><img src="https://x/y.png" />Texto</p>]]></description></item>""" }}</channel></rss>"""

fun expectativas(vararg linhas: Triple<String, String, Int?>) =
    """{"@odata.context":"x","value":[${linhas.joinToString { (data, ano, m) -> """{"Data":"$data","DataReferencia":"$ano","Mediana":$m}""" }}]}"""

private fun velas(dias: List<LocalDate>, preco: (Int) -> Double) = """{"t":${dias.map { it.segundos() }},"c":[${dias.indices.joinToString { "\"${preco(it)}\"" }}]}"""
private fun ultimos(dias: Long, passo: Long = 1) = (dias downTo 0 step passo).map { hoje().minusDays(it) }
private fun sgs(dias: List<LocalDate>, valor: String) = dias.joinToString(",", "[", "]") { """{"data":"${it.format(BR)}","valor":"$valor"}""" }

/** Um preço por dia, dos últimos 400 até ontem. [preco] recebe quantos dias passaram desde o primeiro. */
fun tesouro(vararg titulos: Pair<String, String>, preco: (Int) -> Double) = "Tipo Titulo;Data Vencimento;Data Base;Taxa Compra Manha;Taxa Venda Manha;PU Compra Manha;PU Venda Manha;PU Base Manha\n" +
    titulos.joinToString("\n") { (tipo, vencimento) -> (0..399).joinToString("\n") { "$tipo;$vencimento;${hoje().minusDays(400L - it).format(BR)};0,1;0,1;1,00;1,00;${"%.2f".format(java.util.Locale.of("pt", "BR"), preco(it))}" } }

private val PADRAO: List<Pair<Regex, () -> String>> = listOf(
    Regex("sgs\\.432") to { sgs(listOf(hoje()), "13.75") },
    Regex("sgs\\.433") to { sgs((24L downTo 1).map { hoje().withDayOfMonth(1).minusMonths(it) }, "0.5") },
    Regex("sgs\\.(11|12)/") to { sgs(ultimos(400), "0.05") },
    Regex("mercadobitcoin.*resolution=1w") to { velas(ultimos(3700, 7)) { 1000.0 } },
    Regex("mercadobitcoin.*resolution=1d") to { velas(ultimos(395)) { 1000.0 + it } },
    Regex("olinda.*Selic") to { expectativas(Triple("2026-01-02", "2027", 10), Triple("2026-01-02", "2026", 12), Triple("2025-12-30", "2026", 13)) },
    Regex("olinda.*IPCA") to { expectativas(Triple("2026-01-02", "2026", 5), Triple("2026-01-02", "2027", 4), Triple("2025-12-30", "2026", 9)) },
    Regex("finance\\.yahoo") to { yahoo(*Array(400) { 100 + it / 4.0 }) },
    Regex("tesourotransparente") to { tesouro("Tesouro Selic" to "01/03/2031") { 100 + it / 10.0 } },
    Regex("livecoins") to { rss(
        ItemFalso("Bitcoin cai no fim do ano", "https://livecoins.com.br/c/", listOf("BTCBRL", "Notícias")),
        ItemFalso("Outra moeda lança rede", "https://livecoins.com.br/d/", listOf("BTCBRL", "Notícias"))) },
    Regex("infomoney.*bitcoin") to { rss() },
    Regex("infomoney") to { rss(
        ItemFalso("Ibovespa sobe &#8220;de leve&#8221;", "https://www.infomoney.com.br/mercados/a/", listOf("Mercados")),
        ItemFalso("Guerra em algum lugar", "https://www.infomoney.com.br/mundo/b/", listOf("Mundo"))) },
    Regex("investnews") to { rss(ItemFalso("Tesouro muda regra", "https://investnews.com.br/e/", listOf("Economia"))) },
)

/** Responde sem rede. [trocar] muda, e [derrubar] tira do ar, os endereços que casarem. */
class InternetFalsa : Internet {
    val pedidos = CopyOnWriteArrayList<String>()
    private val trocas = CopyOnWriteArrayList<Pair<Regex, String?>>()

    fun trocar(endereco: String, resposta: String) { trocas.add(0, Regex(endereco) to resposta) }
    fun derrubar(endereco: String) { trocas.add(0, Regex(endereco) to null) }
    fun recomecar() { pedidos.clear(); trocas.clear() }

    override fun baixar(url: String): String {
        pedidos += url
        trocas.find { it.first.containsMatchIn(url) }?.let { return it.second ?: error("fora do ar") }
        return PADRAO.find { it.first.containsMatchIn(url) }?.second?.invoke() ?: error("endereço inesperado: $url")
    }
}
