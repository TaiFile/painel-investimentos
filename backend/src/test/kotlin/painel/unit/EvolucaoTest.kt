package painel.unit

import org.junit.jupiter.api.Test
import painel.features.carteira.repository.LinhaOperacao
import painel.features.evolucao.service.montarEvolucao
import painel.features.evolucao.service.montarGanhos
import painel.features.evolucao.service.rendimentoPorMes
import painel.features.indices.dto.Ponto
import painel.features.indices.service.datasEntre
import painel.features.operacoes.dto.TipoOperacao.COMPRA
import painel.features.operacoes.dto.TipoOperacao.VENDA
import painel.features.proventos.dto.Provento
import painel.features.proventos.dto.TipoProvento
import java.time.LocalDate
import kotlin.math.roundToInt
import kotlin.test.assertEquals
import kotlin.test.assertNull

class EvolucaoTest {
    private fun d(s: String) = LocalDate.parse(s)
    private fun serie(vararg p: Pair<String, Double>) = p.map { Ponto(d(it.first), it.second) }
    private val operacoes = listOf(
        LinhaOperacao(d("2026-01-05"), "AAAA3", COMPRA, 10.0, 10_000),
        LinhaOperacao(d("2026-01-07"), "BBBB3", COMPRA, 1.0, 5_000),
        LinhaOperacao(d("2026-01-08"), "AAAA3", VENDA, 5.0, 6_000),
    )
    private val precos = mapOf("AAAA3" to serie("2026-01-05" to 10.0, "2026-01-06" to 12.0), "BBBB3" to serie("2026-01-07" to 50.0))
    private val datas = listOf("2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08").map(::d)

    @Test
    fun `valor segue o preço, e o colocado só muda com compra e venda`() {
        val e = montarEvolucao(operacoes, precos, null, datas)
        assertEquals(listOf(100.0, 120.0, 170.0, 110.0), e.valor)
        assertEquals(listOf(100.0, 100.0, 150.0, 100.0), e.colocado) // a venda leva metade do custo de AAAA3
        assertNull(e.comparado)
    }

    @Test
    fun `ativo sem preço sai das três linhas e é avisado`() {
        val e = montarEvolucao(operacoes, precos - "BBBB3", serie("2026-01-01" to 1.0), datas)
        assertEquals(listOf("BBBB3"), e.semPreco)
        assertEquals(listOf(100.0, 100.0, 100.0, 50.0), e.colocado)
        assertEquals(listOf(100.0, 100.0, 100.0, 40.0), e.comparado)
    }

    @Test
    fun `índice que começa depois da primeira compra não entra`() =
        assertNull(montarEvolucao(operacoes, precos, serie("2026-01-06" to 1.0), datas).comparado)

    private val rendimento = Provento(1, d("2026-02-02"), "AAAA3", TipoProvento.entries.first(), 3.0)
    private fun ganhos(precos: Map<String, List<Ponto>> = this.precos, hoje: String = "2026-02-03") = montarGanhos(operacoes, listOf(rendimento), precos, d(hoje))

    @Test
    fun `ganho não conta o dinheiro que entrou ou saiu, e soma os rendimentos`() {
        val g = ganhos()!!
        // 5 AAAA3 a 12 e 1 BBBB3 a 50 = 110; mais 60 da venda e 3 de rendimento, menos 150 das compras.
        assertEquals(listOf(100.0, 110.0, 23.0), listOf(g.colocado, g.vale, g.resumo.total.valor))
        assertEquals(23.0 / 150 * 100, g.resumo.total.pct, 1e-9)
        assertEquals(listOf("2026-01" to 20.0, "2026-02" to 3.0), g.meses.map { it.mes to it.ganho.valor })
        assertEquals(listOf(3.0, 23.0), listOf(g.resumo.mes.valor, g.resumo.ano.valor))
        assertEquals(listOf("AAAA3" to 23.0, "BBBB3" to 0.0), g.porAtivo.map { it.ticker to it.resumo.total.valor })
        assertEquals(listOf(3.0, 0.0), g.porAtivo.map { it.recebido })
        // Os dias dos ativos somam os da carteira.
        for (d in g.dias) assertEquals(d.ganho.valor, g.porAtivo.sumOf { a -> a.dias.find { it.data == d.data }?.ganho?.valor ?: 0.0 }, 0.021, "${d.data}")
    }

    @Test
    fun `por dia só entram os dias com preço, e o primeiro parte da compra`() {
        val g = ganhos()!!
        assertEquals(listOf("2026-01-05" to 0.0, "2026-01-06" to 20.0, "2026-01-07" to 0.0), g.dias.map { "${it.data}" to it.ganho.valor })
        assertEquals(20.0, g.dias[1].ganho.pct, 1e-9)
        assertEquals(d("2026-01-07"), g.dia)
    }

    @Test
    fun `meses anteriores à compra não aparecem, e o ano começa do que já valia`() {
        val g = ganhos(precos + ("AAAA3" to serie("2026-01-05" to 10.0, "2026-12-30" to 12.0, "2027-01-04" to 13.0)), "2027-01-05")!!
        assertEquals(12, g.meses.size)
        assertEquals("2026-02", g.meses.first().mes)
        assertEquals(listOf(5.0, 5.0), listOf(g.resumo.dia.valor, g.resumo.ano.valor)) // 5 × (13 − 12)
    }

    @Test
    fun `sem preço desde a compra não há ganho para mostrar`() {
        assertNull(ganhos(emptyMap()))
        assertNull(ganhos(mapOf("AAAA3" to serie("2026-01-02" to 10.0))))
    }

    @Test
    fun `mês a mês - compara com o fim do mês anterior e pula os que não têm dados`() {
        val m = rendimentoPorMes(serie("2026-04-15" to 80.0, "2026-04-30" to 100.0, "2026-05-29" to 110.0, "2026-06-10" to 99.0), d("2026-06-15"))
        assertEquals(listOf("2026-05" to 10, "2026-06" to -10), m.map { it.mes to it.pct.roundToInt() })
    }

    @Test
    fun `quem comprou hoje tem um ponto só`() = assertEquals(listOf(d("2026-01-05")), datasEntre(d("2026-01-05"), d("2026-01-05")))
}
