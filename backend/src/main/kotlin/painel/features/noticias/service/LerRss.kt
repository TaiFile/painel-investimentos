package painel.features.noticias.service

import org.w3c.dom.Element
import org.xml.sax.InputSource
import org.xml.sax.helpers.DefaultHandler
import java.io.StringReader
import java.net.URI
import java.time.DateTimeException
import java.time.Instant
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import javax.xml.parsers.DocumentBuilderFactory

data class ItemRss(val titulo: String, val url: String, val publicadaEm: Instant, val categorias: List<String>)

// Sem DOCTYPE não há entidade externa nem "bomba" de entidades.
private val fabrica = DocumentBuilderFactory.newInstance().apply { setFeature("http://apache.org/xml/features/disallow-doctype-decl", true) }
private val CONTROLE = Regex("[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F]") // proibidos em XML, mas às vezes aparecem

private fun Element.filhos(nome: String): List<String> = (0 until childNodes.length).map(childNodes::item).filter { it.nodeName == nome }
    .map { it.textContent.replace(Regex("<[^>]*>"), "").replace(Regex("\\s+"), " ").trim() }

/** Lê só título, endereço, data e categorias. O texto da matéria fica no site dela. */
fun lerRss(xml: String, site: String): List<ItemRss> {
    val leitor = fabrica.newDocumentBuilder().apply { setErrorHandler(DefaultHandler()) }
    val raiz = leitor.parse(InputSource(StringReader(xml.replace(CONTROLE, "").trimStart('\uFEFF', ' ', '\n', '\r', '\t')))).documentElement
    check(raiz.nodeName == "rss" && raiz.getElementsByTagName("channel").length > 0) { "a resposta não é um feed de notícias" }
    val itens = raiz.getElementsByTagName("item")
    return (0 until itens.length).map { itens.item(it) as Element }.mapNotNull { i ->
        val titulo = i.filhos("title").firstOrNull().orEmpty()
        val url = i.filhos("link").firstOrNull().orEmpty().takeIf { doSite(it, site) }
        val quando = try { ZonedDateTime.parse(i.filhos("pubDate").firstOrNull().orEmpty(), DateTimeFormatter.RFC_1123_DATE_TIME).toInstant() } catch (e: DateTimeException) { null }
        if (titulo.isEmpty() || url == null || quando == null) null else ItemRss(titulo, url, quando, i.filhos("category"))
    }
}

/** O link vai para a tela, então só vale https do próprio site. */
private fun doSite(endereco: String, site: String): Boolean {
    val url = try { URI(endereco) } catch (e: java.net.URISyntaxException) { return false }
    return url.scheme == "https" && url.host != null && (url.host == site || url.host.endsWith(".$site"))
}
