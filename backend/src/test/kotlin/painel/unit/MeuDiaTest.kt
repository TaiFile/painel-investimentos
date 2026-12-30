package painel.unit

import org.junit.jupiter.api.Test
import painel.features.indices.dto.Ponto
import painel.features.meudia.dto.TipoDePonto.ALTA_NO_MES
import painel.features.meudia.dto.TipoDePonto.CONCENTRACAO
import painel.features.meudia.dto.TipoDePonto.LONGE_DA_MAXIMA
import painel.features.meudia.dto.TipoDePonto.QUEDA_NO_MES
import painel.features.meudia.service.montarMeuDia
import java.time.LocalDate
import kotlin.math.roundToInt
import kotlin.test.assertEquals
import kotlin.test.assertNull

class MeuDiaTest {
    private val hoje = LocalDate.of(2026, 6, 30)
    /** Preços nos dias contados para trás a partir de hoje. */
    private fun precos(vararg p: Pair<Long, Double>) = p.map { (atras, preco) -> Ponto(hoje.minusDays(atras), preco) }

    @Test
    fun `soma em reais o que cada ativo mexeu, do maior para o menor`() {
        val d = montarMeuDia(mapOf("AAAA3" to 10.0, "BBBB3" to 1.0), mapOf("AAAA3" to precos(1L to 10.0, 0L to 11.0), "BBBB3" to precos(1L to 100.0, 0L to 80.0)), precos(1L to 100.0, 0L to 101.0))
        assertEquals(listOf("BBBB3", "AAAA3"), d.ativos.map { it.ticker })
        assertEquals(-10.0, d.variacao!!, 0.001)
        assertEquals(-5.0, d.variacaoPct!!, 0.001)
        assertEquals(1.0, d.ibovespaPct!!, 0.001)
    }

    @Test
    fun `ativo sem preço de hoje fica fora da conta e é avisado`() {
        val d = montarMeuDia(mapOf("AAAA3" to 1.0, "BBBB3" to 1.0, "CCCC3" to 1.0), mapOf("AAAA3" to precos(1L to 10.0, 0L to 11.0), "BBBB3" to precos(2L to 1.0, 1L to 9.0)), null)
        assertEquals(1.0, d.variacao!!, 0.001)
        assertEquals(listOf("BBBB3", "CCCC3"), d.semPreco)
        assertNull(d.ibovespaPct)
    }

    @Test
    fun `sem internet não inventa nada`() {
        val d = montarMeuDia(mapOf("AAAA3" to 1.0), emptyMap(), null)
        assertNull(d.data)
        assertNull(d.variacao)
        assertEquals(listOf("AAAA3"), d.semPreco)
    }

    @Test
    fun `pontos de atenção - um por ativo, com concentração primeiro`() {
        val p = montarMeuDia(
            mapOf("CAIU3" to 1.0, "LONG3" to 1.0, "SUBI3" to 1.0, "CALM3" to 10.0),
            mapOf(
                "CAIU3" to precos(200L to 200.0, 31L to 100.0, 0L to 85.0),
                "LONG3" to precos(200L to 200.0, 31L to 101.0, 0L to 100.0),
                "SUBI3" to precos(31L to 100.0, 0L to 115.0),
                "CALM3" to precos(31L to 100.0, 0L to 101.0),
            ), null).pontos
        assertEquals(listOf("CALM3" to CONCENTRACAO, "LONG3" to LONGE_DA_MAXIMA, "CAIU3" to QUEDA_NO_MES, "SUBI3" to ALTA_NO_MES), p.map { it.ticker to it.tipo })
        assertEquals(listOf(77, -50, -15, 15), p.map { it.pct.roundToInt() })
    }
}
