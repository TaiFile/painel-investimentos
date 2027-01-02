package painel.unit

import org.junit.jupiter.api.Test
import painel.apoio.cartaoFalso
import painel.apoio.contaFalsa
import painel.apoio.lancamento
import painel.apoio.tituloFalso
import painel.features.gastos.dto.Categoria
import painel.features.gastos.dto.Gastos
import painel.features.gastos.service.categoriaDe
import painel.features.gastos.service.classificar
import painel.features.gastos.service.lerLancamentos
import painel.features.gastos.service.lugar
import painel.features.gastos.service.montarGastos
import painel.infrastructure.DadosDoBanco
import tools.jackson.databind.JsonNode
import java.time.LocalDate
import java.time.YearMonth
import kotlin.test.assertEquals
import kotlin.test.assertNull

private const val EU = "04000000"
private const val PIX = "05070000"

class GastosUnitTest {
    private val hoje = LocalDate.parse("2026-03-10")
    private val corretora = tituloFalso("i", "EXMP3", 10.0, 1.0, "2026-01-01", tipo = "EQUITY")
    private var n = 0
    private fun l(descricao: String, valor: Double, data: String, categoria: String = "", tipo: String = if (valor < 0) "DEBIT" else "CREDIT") = lancamento("${n++}", descricao, valor, data, tipo, categoria = categoria)
    private fun montar(
        conta: List<JsonNode>, cartao: List<JsonNode>? = null, naCorretora: List<JsonNode> = emptyList(), escolhidas: Map<String, Categoria> = emptyMap(), limites: Map<Categoria, Long> = emptyMap(), mes: String? = null,
    ): Gastos {
        val lidas = lerLancamentos(DadosDoBanco(
            listOf(contaFalsa("c", 5.0, *conta.toTypedArray()), contaFalsa("x", 5.0, *naCorretora.toTypedArray(), instituicao = "Corretora Exemplo")),
            listOf(corretora), listOfNotNull(cartao?.let { cartaoFalso("k", 300.0, *it.toTypedArray()) })))
        return montarGastos(true, lidas.keys.toList(), classificar(lidas.values.flatten(), lidas.keys.toList(), escolhidas), limites, mes?.let(YearMonth::parse), hoje)
    }
    private fun Gastos.resumo() = mes!!.let { listOf(it.entrou, it.gastou, it.guardou, it.sobrou) }

    @Test
    fun `o que chega de outro banco da própria pessoa é ganho, e o que volta para ele desconta`() {
        val r = montar(listOf(l("Pix recebido FULANO DE TAL", 3000.0, "2026-03-01", EU), l("Pix enviado Fulano de Tal", -500.0, "2026-03-05", EU), l("Rendimentos", 1.5, "2026-03-02", "03060000")))
        assertEquals(listOf(2501.5, 0.0, 0.0, 2501.5), r.resumo())
    }

    @Test
    fun `mandar para a corretora ou para o cofrinho é guardar, não gastar`() {
        val r = montar(
            conta = listOf(l("Pix recebido FULANO", 3000.0, "2026-03-01", EU), l("Pix enviado Fulano", -900.0, "2026-03-03", EU), l("Dinheiro reservado Cofrinho Viagem", -400.0, "2026-03-04", EU),
                l("Dinheiro retirado Cofrinho Viagem", 100.0, "2026-03-05", EU), l("Pix recebido FULANO", 50.0, "2026-03-06", EU)),
            naCorretora = listOf(l("Pix recebido de Fulano", 900.0, "2026-03-04", EU), l("Pix enviado para Fulano", -50.0, "2026-03-06", PIX), l("IRRF S/ TÍTULOS", -70.0, "2026-03-06", "15010000"), l("Pix recebido de Mãe", 1000.0, "2026-03-06", PIX)))
        assertEquals(listOf(3000.0, 0.0, 900.0 + 400 - 100 - 50, 3000.0), r.resumo())
        assertEquals(listOf("Banco Exemplo"), r.instituicoes)
    }

    @Test
    fun `movimento dentro da corretora não se confunde com o que chegou na conta`() {
        val lidas = lerLancamentos(DadosDoBanco(listOf(
            contaFalsa("c", 5.0, l("Pix recebido FULANO", 700.0, "2026-03-02", EU)),
            contaFalsa("x", 5.0, l("Transferência para conta investimento", -700.0, "2026-03-02", EU), instituicao = "Corretora Exemplo"),
            contaFalsa("y", 5.0, l("TED recebida", 700.0, "2026-03-02", "05080000"), instituicao = "Corretora Exemplo")), listOf(corretora)))
        assertEquals(listOf(700.0, 0.0, 0.0, 700.0), montarGastos(true, lidas.keys.toList(), classificar(lidas.values.flatten(), lidas.keys.toList(), emptyMap()), emptyMap(), null, hoje).resumo())
    }

    @Test
    fun `a compra no cartão é o gasto, e o pagamento da fatura não conta de novo`() {
        val conta = listOf(l("Débito automático Fatura do cartão", -120.0, "2026-03-09", "05060000"), l("Pagamento de fatura Cartão de crédito", -80.0, "2026-03-09", "07000000"))
        val cartao = listOf(l("PADARIA X", 120.0, "2026-03-02", "10000000", "DEBIT"), l("Débito automático total", -120.0, "2026-03-09", "05060000", "CREDIT"), l("PADARIA X", -20.0, "2026-03-03", "10000000", "CREDIT"))
        assertEquals(100.0, montar(conta, cartao).mes!!.gastou) // com o estorno de 20
        assertEquals(80.0, montar(conta).mes!!.gastou, "sem ver o cartão, a fatura é o único sinal do gasto")
    }

    @Test
    fun `compra devolvida por inteiro some, mesmo classificada como investimento`() {
        val r = montar(listOf(l("Pagamento com Pix CAMBIO LTDA", -800.0, "2026-03-03", "03000000"), l("Reembolso de pagamento com Pix CAMBIO LTDA", 800.0, "2026-03-03", "05000000"), l("Pagamento Bar", -30.0, "2026-03-03", "11010000")))
        assertEquals(listOf(0.0, 30.0, 0.0, -30.0), r.resumo())
    }

    @Test
    fun `transferência própria mal classificada é reconhecida pelo nome`() {
        val r = montar(listOf(l("Pix recebido FULANO DE TAL", 100.0, "2026-03-01", EU), l("Pix enviado Fulano de Tal", -40.0, "2026-03-02", PIX), l("Pix enviado Beltrano", -10.0, "2026-03-02", PIX)))
        assertEquals(listOf(60.0, 10.0, 0.0, 50.0), r.resumo())
        assertEquals(Categoria.PESSOAS, r.categorias.single().categoria)
    }

    @Test
    fun `mês atual compara com o anterior só até o mesmo dia`() {
        val gastos = listOf(l("Bar", -10.0, "2026-02-05", "11010000"), l("Bar", -90.0, "2026-02-20", "11010000"), l("Bar", -25.0, "2026-03-09", "11010000"))
        val r = montar(gastos, limites = mapOf(Categoria.RESTAURANTES to 2000, Categoria.LAZER to 5000))
        assertEquals(listOf(25.0, 10.0, 20.0), r.categorias.first().let { listOf(it.valor, it.antes, it.limite) })
        assertEquals(listOf(Categoria.RESTAURANTES, Categoria.LAZER), r.categorias.map { it.categoria }, "categoria com limite aparece mesmo sem gasto")
        assertEquals(listOf(10, 28), listOf(r.ritmo.atual.size, r.ritmo.anterior.size))
        assertEquals(listOf(25.0, 100.0), listOf(r.ritmo.atual.last(), r.ritmo.anterior.last()))
        assertEquals("2026-02", montar(gastos, mes = "2020-01").mes!!.mes)
        assertEquals(100.0, montar(gastos, mes = "2026-02").mes!!.gastou)
    }

    @Test
    fun `contas fixas - mesmo lugar e valor parecido por três meses`() {
        fun mensal(nome: String, valor: Double) = listOf("2026-01-05", "2026-02-06", "2026-03-05").map { l(nome, -valor, it, "09000000") }
        val r = montar(mensal("Assinatura X", 20.0) + mensal("Mercado", 50.0) + listOf(l("Mercado", -50.0, "2026-03-06")) + mensal("Só dois", 9.0).drop(1))
        assertEquals(listOf("Assinatura X" to 20.0), r.fixas.map { it.descricao to it.valor })
        assertEquals(5, r.fixas.single().dia)
    }

    @Test
    fun `categoria escolhida vale para o mesmo lugar`() {
        assertEquals("padaria x", lugar("Pagamento com Pix Padaria X"))
        assertEquals("padaria x", lugar("Padaria  X 2/10"))
        assertEquals("2/10", lugar("2/10"))
        val r = montar(listOf(l("Pagamento Padaria X", -5.0, "2026-03-01", "05000000"), l("Padaria X", -6.0, "2026-03-02", "08000000")), escolhidas = mapOf("padaria x" to Categoria.MERCADO))
        assertEquals(listOf(Categoria.MERCADO to 11.0), r.categorias.map { it.categoria to it.valor })
    }

    @Test
    fun `categorias da Pluggy, do detalhe ao geral`() {
        assertEquals(listOf(Categoria.DELIVERY, Categoria.RESTAURANTES, Categoria.TRANSPORTE, Categoria.PESSOAS, Categoria.OUTROS, Categoria.OUTROS),
            listOf("11020000", "11000000", "19050001", "05090004", "05000000", "").map { categoriaDe(it) })
        assertEquals(listOf(Categoria.DELIVERY, Categoria.COMPRAS, Categoria.TAXAS, Categoria.PESSOAS), listOf("08000000" to "99Food *Lanches", "10000000" to "Pagamento Mercado Livre Monitor", "10000000" to "Débito por dívida Empréstimos", "05000000" to "Pix enviado Beltrano").map { (c, d) -> categoriaDe(c, d) })
    }

    @Test
    fun `compra por Pix com rótulo de cartão é gasto, e o lugar conhecido empresta a categoria`() {
        val r = montar(listOf(l("Pagamento com QR Pix LOJA X", -40.0, "2026-03-01", "05100000"), l("Pagamento Boteco Y", -15.0, "2026-03-01", "05000000")), listOf(l("BOTECO Y", 20.0, "2026-03-02", "11010000", "DEBIT")))
        assertEquals(listOf(Categoria.OUTROS to 40.0, Categoria.RESTAURANTES to 35.0), r.categorias.map { it.categoria to it.valor })
    }

    @Test
    fun `sem lançamentos não há mês`() {
        val r = montar(emptyList())
        assertNull(r.mes)
        assertEquals(0, r.meses.size)
    }
}
