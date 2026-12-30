package painel.unit

import org.junit.jupiter.api.Test
import painel.common.Classe
import painel.common.ErroDePedido
import painel.features.ativos.dto.Ativo
import painel.features.carteira.repository.Dados
import painel.features.carteira.repository.LinhaCotacao
import painel.features.carteira.repository.LinhaFechamento
import painel.features.carteira.repository.LinhaOperacao
import painel.features.carteira.repository.LinhaProvento
import painel.features.carteira.service.montarPainel
import painel.features.operacoes.dto.TipoOperacao.COMPRA
import java.time.LocalDate
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertFailsWith

class MontarPainelTest {
    private fun d(dia: Int) = LocalDate.of(2026, 1, dia)
    private val base = Dados(
        ativos = listOf(Ativo("AAAA3", "A", Classe.ACAO), Ativo("BBBB11", "B", Classe.ETF)),
        operacoes = listOf(LinhaOperacao(d(5), "AAAA3", COMPRA, 10.0, 10_000), LinhaOperacao(d(5), "BBBB11", COMPRA, 1.0, 5_000)),
        proventos = emptyList(), fechamentos = emptyList(), cotacoes = emptyList(),
    )
    private fun fechamento(dia: Int, ibovespa: Double? = null) = LinhaFechamento(d(dia), ibovespa, null)
    private fun preco(dia: Int, ticker: String, centavos: Long, anterior: Long? = null) = LinhaCotacao(d(dia), ticker, centavos, anterior)

    @Test
    fun `sem fechamento, mostra as posições sem inventar valor`() {
        val p = montarPainel(base)
        assertNull(p.data)
        assertNull(p.diaValor)
        assertEquals(listOf(0.0, 0.0, 0.0), listOf(p.valor, p.investido, p.resultado))
        assertEquals(listOf(null, null), p.posicoes.map { it.preco })
    }

    @Test
    fun `ativo sem nenhum preço fica fora do valor e do investido`() {
        val p = montarPainel(base.copy(fechamentos = listOf(fechamento(6)), cotacoes = listOf(preco(6, "AAAA3", 1_100, 1_000))))
        assertEquals(listOf(110.0, 100.0, 10.0, 10.0, 10.0, 10.0), listOf(p.valor, p.investido, p.resultado, p.resultadoPct, p.diaValor, p.diaPct))
        assertEquals(listOf("BBBB11"), p.semPrecoDoDia)
    }

    @Test
    fun `sem o preço anterior, não calcula a variação do dia`() {
        val p = montarPainel(base.copy(fechamentos = listOf(fechamento(6)), cotacoes = listOf(preco(6, "AAAA3", 1_100))))
        assertNull(p.diaValor)
        assertNull(p.posicoes.first { it.ticker == "AAAA3" }.diaPct)
    }

    @Test
    fun `ordena pelo valor e recusa data que não existe`() {
        val dados = base.copy(fechamentos = listOf(fechamento(6)), cotacoes = listOf(preco(6, "AAAA3", 100), preco(6, "BBBB11", 9_000)))
        assertEquals(listOf("BBBB11", "AAAA3"), montarPainel(dados).posicoes.map { it.ticker })
        assertFailsWith<ErroDePedido> { montarPainel(dados, d(7)) }
    }

    @Test
    fun `um dia antigo não enxerga o que veio depois`() {
        val dados = base.copy(
            fechamentos = listOf(fechamento(6, 1.0), fechamento(7, -1.0)),
            cotacoes = listOf(preco(6, "AAAA3", 1_000), preco(7, "AAAA3", 2_000, 1_000)),
            operacoes = base.operacoes + LinhaOperacao(d(7), "AAAA3", COMPRA, 90.0, 90_000),
            proventos = listOf(LinhaProvento(d(6), 100), LinhaProvento(d(7), 200)),
        )
        montarPainel(dados, d(6)).let { assertEquals(listOf(100.0, 1.0, 1.0), listOf(it.valor, it.proventos, it.ibovespaPct)) }
        montarPainel(dados).let { assertEquals(listOf(2000.0, 3.0, -1.0), listOf(it.valor, it.proventos, it.ibovespaPct)) }
    }
}
