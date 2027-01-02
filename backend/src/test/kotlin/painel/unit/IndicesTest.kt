package painel.unit

import org.junit.jupiter.api.Test
import painel.apoio.YAHOO_VAZIO
import painel.apoio.expectativas
import painel.apoio.yahoo
import painel.features.comparacao.service.Movimento
import painel.features.comparacao.service.ganhoSeguindo
import painel.features.focus.service.lerExpectativas
import painel.features.indices.service.Periodo
import painel.features.indices.dto.Ponto
import painel.features.indices.service.acumularPorDia
import painel.features.indices.service.acumularPorMes
import painel.features.indices.service.datasDoPeriodo
import painel.features.indices.service.lerMercadoBitcoin
import painel.features.indices.service.lerSgs
import painel.features.indices.service.lerYahoo
import painel.features.indices.service.nivelEm
import painel.features.indices.service.ouroPorGrama
import painel.features.indices.service.taxasEm
import painel.features.indices.service.ultimaVariacao
import painel.features.indices.service.rendimentoNoPeriodo
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import kotlin.math.roundToInt
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertFailsWith

class IndicesTest {
    private fun d(s: String) = LocalDate.parse(s)
    private fun serie(vararg p: Pair<String, Double>) = p.map { Ponto(d(it.first), it.second) }

    @Test
    fun `Banco Central - converte data e número`() {
        assertEquals(serie("2026-11-01" to 0.36), lerSgs("""[{"data":"01/11/2026","valor":"0.36"}]"""))
        assertFailsWith<IllegalStateException> { lerSgs("[]") }
    }

    @Test
    fun `taxa mensal acumula com juros compostos e vale no fim do mês`() {
        val p = acumularPorMes(serie("2026-01-01" to 1.0, "2026-02-01" to 1.0))
        assertEquals(listOf("2025-12-31", "2026-01-31", "2026-02-28"), p.map { it.data.toString() })
        assertEquals(102.01, p.last().nivel, 0.001)
    }

    @Test
    fun `Yahoo - usa o fuso da bolsa e pula dias sem preço`() {
        // 23h em São Paulo já é o dia seguinte em UTC.
        assertEquals(serie("2026-06-07" to 10.0, "2026-06-10" to 12.0), lerYahoo(yahoo(10.0, null, 0.0, 12.0, fim = Instant.parse("2026-06-11T02:00:00Z"))))
        assertFailsWith<IllegalStateException> { lerYahoo(YAHOO_VAZIO) }
    }

    @Test
    fun `Yahoo - o preço do último pregão pode vir só no resumo`() {
        fun comResumo(quando: String) = yahoo(10.0, 11.0, null, fim = Instant.parse("2026-06-10T14:00:00Z"))
            .replace(""""gmtoffset":-10800""", """"gmtoffset":-10800,"regularMarketPrice":12.5,"regularMarketTime":${Instant.parse(quando).epochSecond}""")
        assertEquals(serie("2026-06-08" to 10.0, "2026-06-09" to 11.0, "2026-06-10" to 12.5), lerYahoo(comResumo("2026-06-10T21:05:00Z")))
        assertEquals(serie("2026-06-08" to 10.0, "2026-06-09" to 11.0), lerYahoo(comResumo("2026-06-09T21:05:00Z")))
    }

    @Test
    fun `bitcoin - junta semanas antigas com dias recentes, sem repetir`() {
        fun t(s: String) = d(s).atStartOfDay(ZoneOffset.UTC).toEpochSecond()
        val semanas = """{"t":[${t("2026-01-05")},${t("2026-01-12")}],"c":["10","20"]}"""
        val dias = """{"t":[${t("2026-01-13")},${t("2026-01-14")}],"c":["21","22"]}"""
        assertEquals(serie("2026-01-11" to 10.0, "2026-01-13" to 21.0), lerMercadoBitcoin(semanas, dias, d("2026-01-13")))
    }

    @Test
    fun `datas vão do começo até hoje, sem passar de 121`() {
        val datas = datasDoPeriodo(d("2026-12-29"), Periodo.DEZ_ANOS)
        assertEquals(listOf<Any>(d("2016-12-29"), d("2026-12-29"), 121), listOf(datas.first(), datas.last(), datas.size))
        assertEquals(d("2026-02-28"), datasDoPeriodo(d("2026-08-31"), Periodo.SEIS_MESES).first())
    }

    @Test
    fun `rendimento parte de zero e repete o último preço nos dias parados`() {
        val r = assertNotNull(rendimentoNoPeriodo(serie("2025-12-30" to 100.0, "2026-01-02" to 110.0), listOf("2026-01-01", "2026-01-02", "2026-01-04").map(::d)))
        assertEquals(listOf(0, 10, 10), r.valores.map { it?.roundToInt() })
        assertNull(r.desde)
    }

    @Test
    fun `sem dados no começo, avisa desde quando eles existem`() {
        val r = assertNotNull(rendimentoNoPeriodo(serie("2026-03-01" to 50.0, "2026-06-01" to 100.0), listOf("2026-01-01", "2026-03-01", "2026-06-01").map(::d)))
        assertEquals(listOf(null, 0.0, 100.0), r.valores)
        assertEquals(d("2026-03-01"), r.desde)
    }

    @Test
    fun `dado atrasado, como o IPCA, para a linha em vez de esticar`() {
        val r = assertNotNull(rendimentoNoPeriodo(serie("2025-12-31" to 100.0, "2026-01-31" to 101.0), listOf("2026-01-01", "2026-01-31", "2026-02-15", "2026-02-28").map(::d)))
        assertEquals(listOf(0, 1, null, null), r.valores.map { it?.roundToInt() })
        assertEquals(1.0, r.variacaoPct, 0.001)
    }

    @Test
    fun `taxa em cada data - desfaz o acumulado e leva a diária para o ano`() {
        val datas = listOf("2025-12-31", "2026-01-31", "2026-02-10", "2026-02-28").map(::d)
        assertEquals(listOf(null, 1.0, 1.0, 0.5), acumularPorMes(serie("2026-01-01" to 1.0, "2026-02-01" to 0.5)).taxasEm(datas, vezesNoAno = 1))
        val diaria = acumularPorDia(serie("2026-01-05" to 0.05, "2026-01-06" to 0.05))
        assertEquals(listOf(13.42), diaria.taxasEm(listOf(d("2026-01-06")), vezesNoAno = 252))
    }

    @Test
    fun `última variação - precisa de dois dados`() {
        assertEquals(10.0, serie("2026-01-02" to 10.0, "2026-01-05" to 11.0).ultimaVariacao()!!, 0.001)
        assertNull(serie("2026-01-02" to 10.0).ultimaVariacao())
    }

    @Test
    fun `ouro - de dólares por onça para reais por grama`() {
        val ouro = ouroPorGrama(serie("2026-01-01" to 1.0, "2026-01-05" to 31.1034768), serie("2026-01-02" to 5.0, "2026-01-06" to 9.0))
        assertEquals(listOf(d("2026-01-05")), ouro.map { it.data }) // sem dólar anterior, o primeiro dia sai
        assertEquals(5.0, ouro.single().nivel, 0.0001)
    }

    @Test
    fun `nível de um dia sem pregão é o do pregão anterior`() {
        val s = serie("2026-01-02" to 10.0, "2026-01-05" to 11.0)
        assertEquals(listOf(null, 10.0, 10.0, 11.0, 11.0), listOf("2026-01-01", "2026-01-02", "2026-01-04", "2026-01-05", "2026-02-01").map { s.nivelEm(d(it)) })
    }

    @Test
    fun `mesmo dinheiro em outro índice - cada aporte rende só desde o dia dele`() {
        val s = serie("2026-01-01" to 100.0, "2026-02-01" to 110.0, "2026-03-01" to 121.0)
        val movimentos = listOf(Movimento(d("2026-01-01"), 1000.0), Movimento(d("2026-02-01"), 1000.0), Movimento(d("2026-03-01"), -500.0))
        assertEquals(310.0, ganhoSeguindo(movimentos, s, d("2026-03-01"))!!, 0.001) // 21% de 1000 + 10% de 1000
        assertNull(ganhoSeguindo(listOf(Movimento(d("2025-12-01"), 1.0)), s, d("2026-03-01")))
    }

    @Test
    fun `Focus - resposta vazia ou sem número é falha, não zero`() {
        assertFailsWith<IllegalStateException> { lerExpectativas("""{"value":[]}""") }
        assertFailsWith<IllegalStateException> { lerExpectativas(expectativas(Triple("2026-01-02", "2026", null))) }
    }
}
