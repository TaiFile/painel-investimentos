package painel.unit

import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.ValueSource
import painel.common.Classe
import painel.common.paraCentavos
import painel.common.paraReais
import painel.common.semZeros
import painel.features.ativos.service.classificar
import painel.features.importacaob3.dto.DeOperacao
import painel.features.importacaob3.service.interpretar
import painel.mcp.incluirPainel
import tools.jackson.databind.json.JsonMapper
import kotlin.test.assertEquals
import kotlin.test.assertFails
import kotlin.test.assertIs
import kotlin.test.assertNull

class RegrasDeEntradaTest {
    @Test
    fun `centavos não acumulam erro de ponto flutuante`() {
        assertEquals(30, paraCentavos(0.1 + 0.2))
        assertEquals(9_999, paraCentavos(3 * 33.33))
        assertEquals(1234.56, paraReais(123_456L))
    }

    @ParameterizedTest
    @CsvSource("10.0, 10", "0.5, 0.5", "1500.0, 1500", "100000000.0, 100000000", "0.00000001, 0.00000001")
    fun `números sem zeros sobrando`(n: Double, texto: String) = assertEquals(texto, n.semZeros())

    @ParameterizedTest
    @CsvSource(
        "ACOES FUNDAMENTOS FUNDO DE I, ETF", "TREND ETF NASDAQ 100 FDO. ÍNDICE, ETF", "LOGISTICA FII RESP LTDA, FUNDO_IMOBILIARIO",
        "FUNDO DE INVESTIMENTO IMOBILIÁRIO, FUNDO_IMOBILIARIO", "INDUSTRIAS ROMI S.A., ACAO")
    fun `classifica pelo nome`(nome: String, classe: Classe) = assertEquals(classe, classificar(nome))

    @Test
    fun `a chave do extrato mantém o formato já gravado no banco`() {
        val l = interpretar(true, "Transferência - Liquidação", "TEST3 - Empresa  Teste", "07/01/2026", 10.0, 100.5)
        assertIs<DeOperacao>(l)
        assertEquals("2026-01-07|TEST3|compra|10|10050", l.base)
        assertEquals("Empresa Teste", l.nome)
    }

    @ParameterizedTest
    @ValueSource(strings = ["Tesouro Selic 2031", "TEST3", "test3 - Nome"])
    fun `ignora o que não é papel de bolsa`(produto: String) =
        assertNull(interpretar(true, "Transferência - Liquidação", produto, "07/01/2026", 1.0, 1.0))

    @Test
    fun `inclui o painel no Claude sem mexer no resto`() {
        val json = JsonMapper()
        val antes = """{"tema":"escuro","mcpServers":{"outro":{"command":"x"}}}"""
        val depois = json.readTree(incluirPainel(antes, "/bin/docker", "caixa"))
        assertEquals("escuro", depois.path("tema").asString())
        assertEquals("x", depois.path("mcpServers").path("outro").path("command").asString())
        assertEquals("""{"command":"/bin/docker","args":["exec","-i","caixa","/app/mcp"]}""", depois.path("mcpServers").path("painel-investimentos").toString())
        assertEquals(1, json.readTree(incluirPainel("{}", "d", "c")).path("mcpServers").size())
        assertFails { incluirPainel("[]", "d", "c") }
    }
}
