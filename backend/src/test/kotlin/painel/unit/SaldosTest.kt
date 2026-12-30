package painel.unit

import org.junit.jupiter.api.Test
import painel.common.ErroDePedido
import painel.features.carteira.repository.LinhaOperacao
import painel.features.carteira.service.Saldo
import painel.features.carteira.service.calcularSaldos
import painel.features.operacoes.dto.TipoOperacao.COMPRA
import painel.features.operacoes.dto.TipoOperacao.VENDA
import java.time.LocalDate
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith

class SaldosTest {
    private fun compra(quantidade: Double, centavos: Long) = LinhaOperacao(LocalDate.of(2026, 1, 5), "TEST3", COMPRA, quantidade, centavos)
    private fun venda(quantidade: Double, centavos: Long) = LinhaOperacao(LocalDate.of(2026, 1, 5), "TEST3", VENDA, quantidade, centavos)

    @Test
    fun `soma compras no custo`() =
        assertEquals(Saldo(20.0, 30_000.0), calcularSaldos(listOf(compra(10.0, 10_000), compra(10.0, 20_000))).porTicker["TEST3"])

    @Test
    fun `venda parcial mantém o preço médio e apura o lucro`() {
        val (saldos, lucro) = calcularSaldos(listOf(compra(20.0, 30_000), venda(5.0, 9_000)))
        assertEquals(Saldo(15.0, 22_500.0), saldos["TEST3"])
        assertEquals(1_500.0, lucro)
    }

    @Test
    fun `vender tudo zera o custo, e uma compra nova começa do zero`() {
        val (saldos, lucro) = calcularSaldos(listOf(compra(3.0, 1_000), venda(3.0, 900), compra(1.0, 500)))
        assertEquals(Saldo(1.0, 500.0), saldos["TEST3"])
        assertEquals(-100.0, lucro, 0.001)
    }

    @Test
    fun `frações não deixam resto`() =
        assertEquals(0.0, calcularSaldos(listOf(compra(0.1, 100), compra(0.2, 200), venda(0.3, 300))).porTicker.getValue("TEST3").quantidade)

    @Test
    fun `recusa vender mais do que havia na data`() {
        val e = assertFailsWith<ErroDePedido> { calcularSaldos(listOf(compra(5.0, 500), venda(6.0, 600))) }
        assertContains(e.message!!, Regex("Venda de 6 TEST3.*só havia 5 "))
    }

    @Test
    fun `carteira vazia`() = assertEquals(emptyMap(), calcularSaldos(emptyList()).porTicker)
}
