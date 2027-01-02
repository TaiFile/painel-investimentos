package painel.unit

import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.ValueSource
import painel.apoio.ItemFalso
import painel.apoio.rss
import painel.common.Classe
import painel.features.ativos.dto.Ativo
import painel.features.noticias.service.ItemRss
import painel.features.noticias.dto.Tema
import painel.features.noticias.service.citadoEm
import painel.features.noticias.service.classificar
import painel.features.noticias.service.lerRss
import painel.features.noticias.service.termosDoAtivo
import java.time.Instant
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertFails
import kotlin.test.assertFailsWith

class NoticiasTest {
    private fun item(titulo: String, vararg categorias: String) = ItemRss(titulo, "https://x", Instant.EPOCH, categorias.toList())

    @ParameterizedTest
    @CsvSource(nullValues = ["-"], value = [
        "Ibovespa fecha em alta, Mercados, BRASIL",
        "Empresa tem lucro maior, Mercados;Balanços, BRASIL",
        "LCI e LCA vão pagar imposto, Outros, BRASIL",
        "Bitcoin recua com juros altos, Mercados;Criptomoedas, BITCOIN",
        "Moeda digital bate recorde, Bitcoin, BITCOIN",
        "Bolsa de Nova York cai, Mercados;EUA, -",
        "Protesto na capital, Mundo, -",
        "Tribunal escolhe ministros, Política, -",
        "O segredo das salas VIP, Negócios;Turismo, -",
    ])
    fun `o que entra em cada aba`(titulo: String, categorias: String, tema: Tema?) =
        assertEquals(tema, classificar(item(titulo, *categorias.split(";").toTypedArray()), soCripto = false))

    @Test
    fun `de um site de cripto, só entra o que fala de bitcoin`() {
        assertNull(classificar(item("Banco Central aprova regra", "BTCBRL", "BTCNEWS"), soCripto = true))
        assertEquals(Tema.BITCOIN, classificar(item("BTC tem pior mês", "BTCBRL"), soCripto = true))
    }

    @ParameterizedTest
    @CsvSource(
        "PETR4, PETROLEO BRASILEIRO S.A. PETROBRAS, PETR4 sobe 2%, true",
        "PETR4, PETROLEO BRASILEIRO S.A. PETROBRAS, Lucro de bancos cresce, false",
        "PETR4, PETROLEO BRASILEIRO S.A. PETROBRAS, Petrobras corta preço, true",
        "ROMI3, INDUSTRIAS ROMI S.A., Romi anuncia dividendos, true",
        "VALE3, VALE S.A., Vale paga dividendos em março, true",
        "VALE3, VALE S.A., Vale a pena investir em CDB?, false",
        "BNCO3, BANCO DO BRASIL S.A., Economia do Brasil cresce, false",
        "BNCO3, BANCO DO BRASIL S/A, Banco do Brasil lucra mais, true",
        "NDQX11, TREND ETF NASDAQ 100 FDO. ÍNDICE, Nasdaq bate recorde, true",
        "XBTC11, BTG PACTUAL BITCOIN FUNDO DE INDICE, Bitcoin cai, true",
        "XBTC11, BTG PACTUAL BITCOIN FUNDO DE INDICE, BTG Pactual contrata, false",
        "XPTO11, ACOES FUNDAMENTOS FUNDO DE I, Ações em alta, false")
    fun `liga a notícia ao ativo certo`(ticker: String, nome: String, titulo: String, cita: Boolean) =
        assertEquals(cita, termosDoAtivo(Ativo(ticker, nome, Classe.ACAO)).citadoEm(titulo))

    @Test
    fun `limpa o título e guarda só o necessário`() {
        val quando = Instant.parse("2026-01-02T03:04:05Z")
        val feed = rss(ItemFalso("Lucro de R$ 10 &#8220;bi&#8221; &lt;b&gt;hoje&lt;/b&gt;", "https://www.site.com.br/a/", listOf("Mercados"), quando))
        assertEquals(listOf(ItemRss("Lucro de R$ 10 “bi” hoje", "https://www.site.com.br/a/", quando, listOf("Mercados"))), lerRss(feed, "site.com.br"))
    }

    @ParameterizedTest
    @ValueSource(strings = ["javascript:alert(1)", "http://site.com.br/a", "https://outro.com/a", "https://falsosite.com.br/a", "nada"])
    fun `recusa link suspeito`(link: String) = assertEquals(emptyList(), lerRss(rss(ItemFalso("Bolsa", link)), "site.com.br"))

    @Test
    fun `página de erro no lugar do feed vira falha`() {
        assertFailsWith<IllegalStateException> { lerRss("<html><body>Bloqueado</body></html>", "site.com.br") }
    }

    @Test
    fun `recusa entidades maliciosas`() {
        assertFails { lerRss("""<?xml version="1.0"?><!DOCTYPE r [<!ENTITY a SYSTEM "file:///etc/passwd">]><rss><channel><item><title>&a;</title></item></channel></rss>""", "site.com.br") }
    }
}
