package painel.unit

import org.junit.jupiter.api.Test
import painel.features.carteira.repository.LinhaOperacao
import painel.features.indices.dto.Ponto
import painel.features.operacoes.dto.TipoOperacao
import painel.features.proventos.dto.Provento
import painel.features.proventos.dto.TipoProvento
import painel.features.rendafixa.dto.TipoAplicacao
import painel.features.rendafixa.dto.TipoLancamento
import painel.features.rendafixa.repository.LinhaAplicacao
import painel.features.rendafixa.repository.LinhaLancamento
import painel.features.rendafixa.service.cofrinho
import painel.features.rendafixa.service.lerTesouro
import painel.features.rendafixa.service.noTesouro
import painel.features.rentabilidade.service.ParteBolsa
import painel.features.rentabilidade.service.ParteCofrinho
import painel.features.rentabilidade.service.ParteTitulo
import painel.features.rentabilidade.service.montarRentabilidade
import java.time.LocalDate
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNull

class RentabilidadeUnitTest {
    private fun d(s: String) = LocalDate.parse("2026-$s")
    private fun serie(vararg p: Pair<String, Double>) = p.map { Ponto(d(it.first), it.second) }
    private val hoje = d("02-04")
    // 1% por dia útil. O de hoje ainda não saiu.
    private val cdi = serie("01-29" to 100.0, "01-30" to 101.0, "02-02" to 102.01, "02-03" to 103.0301)
    private fun lancamento(tipo: TipoLancamento, dia: String, quantidade: Double?, valor: Double) = LinhaLancamento("$tipo$dia", "t", d(dia), tipo, (valor * 100).toLong(), quantidade)

    @Test
    fun `depositar não parece ganho, e resgatar não parece perda`() {
        // O preço sobe 10% em 30 de janeiro e depois fica parado. No meio, entra e sai dinheiro.
        val precos = serie("01-29" to 10.0, "01-30" to 11.0, "02-03" to 11.0)
        val movimentos = listOf(lancamento(TipoLancamento.DEPOSITO, "02-02", 90.0, 990.0), lancamento(TipoLancamento.RETIRADA, "02-03", 50.0, 550.0))
        val r = montarRentabilidade(listOf(ParteTitulo(50.0, 550.0, movimentos, precos, d("01-29"))), cdi, hoje)!!
        assertEquals(listOf("01-29", "01-30", "02-02", "02-03", "02-04").map(::d), r.datas)
        assertEquals(listOf(0.0, 10.0, 10.0, 10.0, 10.0), r.carteira)
        assertEquals(listOf(0.0, 1.0, 2.01, 3.0301, 3.0301), r.cdi)
        assertEquals(10.0, r.ganho.last(), "10 títulos que subiram R$ 1")
        assertEquals(550.0, r.vale)
    }

    @Test
    fun `cada parte pesa pelo tamanho que tinha no dia`() {
        val grande = ParteTitulo(9.0, 90.0, emptyList(), serie("01-29" to 10.0, "01-30" to 10.0), d("01-29"))
        val pequena = ParteTitulo(1.0, 20.0, emptyList(), serie("01-29" to 10.0, "01-30" to 20.0), d("01-29"))
        assertEquals(10.0, montarRentabilidade(listOf(grande, pequena), cdi, hoje)!!.carteira.last())
    }

    @Test
    fun `bolsa - compra, venda e rendimento`() {
        fun op(dia: String, tipo: TipoOperacao, q: Double, valor: Long) = LinhaOperacao(d(dia), "EXMP3", tipo, q, valor)
        val precos = mapOf("EXMP3" to serie("01-28" to 10.0, "01-30" to 10.0, "02-02" to 11.0, "02-03" to 11.0))
        val r = montarRentabilidade(listOf(ParteBolsa(
            listOf(op("01-30", TipoOperacao.COMPRA, 10.0, 10_000), op("02-03", TipoOperacao.VENDA, 5.0, 5_500)),
            listOf(Provento(1, d("02-04"), "EXMP3", TipoProvento.DIVIDENDO, 5.5)), precos, hoje)), cdi, hoje)!!
        assertEquals(d("01-29"), r.datas.first())
        // +10% em 02/02 e, em 04/02, R$ 5,50 sobre os R$ 55 que sobraram: 1,1 × 1,1.
        assertEquals(listOf(0.0, 0.0, 10.0, 10.0, 21.0), r.carteira)
        assertEquals(listOf(15.5, 55.0), listOf(r.ganho.last(), r.vale))
    }

    @Test
    fun `cofrinho a 100 por cento do CDI anda junto com ele`() {
        val a = cofrinho(listOf(lancamento(TipoLancamento.DEPOSITO, "01-29", null, 100.0), lancamento(TipoLancamento.DEPOSITO, "01-30", null, 500.0)), null, cdi, emptyList(), hoje)!!
        val r = montarRentabilidade(listOf(ParteCofrinho(a)), cdi, hoje)!!
        assertEquals(r.cdi, r.carteira)
    }

    @Test
    fun `sem partes ou sem CDI não há o que mostrar`() {
        assertNull(montarRentabilidade(emptyList(), cdi, hoje))
        assertNull(montarRentabilidade(listOf(ParteTitulo(1.0, 1.0, emptyList(), serie("01-05" to 1.0), d("01-05"))), cdi, hoje))
    }

    private val titulo = LinhaAplicacao("t", TipoAplicacao.TITULO, "X", "Tesouro IPCA+ com juros 2045", vencimento = LocalDate.parse("2045-05-15"))

    @Test
    fun `acha o título no arquivo do Tesouro`() {
        assertEquals("Tesouro IPCA+ com Juros Semestrais|15/05/2045", noTesouro(titulo))
        assertEquals("Tesouro Selic|01/03/2031", noTesouro(titulo.copy(nome = "Tesouro Selic 2031", vencimento = LocalDate.parse("2031-03-01"))))
        assertNull(noTesouro(titulo.copy(nome = "CDB BANCO X")))
        assertNull(noTesouro(titulo.copy(vencimento = null)))
    }

    @Test
    fun `lê só os títulos pedidos, em ordem, e avisa se o arquivo mudar`() {
        val arquivo = """
            Tipo Titulo;Data Vencimento;Data Base;Taxa Compra Manha;Taxa Venda Manha;PU Compra Manha;PU Venda Manha;PU Base Manha
            Tesouro Selic;01/03/2031;03/02/2026;0,08;0,09;18000,10;17999,10;17998,55
            Tesouro Selic;01/03/2031;02/02/2026;0,08;0,09;18000,10;17999,10;17.990,5
            Tesouro Selic;01/03/2029;02/02/2026;0,08;0,09;1,00;1,00;1,00
            Tesouro Selic;01/03/2031;02/02/2020;0,08;0,09;1,00;1,00;1,00
            Tesouro Selic;01/03/2031;04/02/2026;;;;;
        """.trimIndent()
        val pedido = setOf("Tesouro Selic|01/03/2031")
        assertEquals(mapOf(pedido.single() to serie("02-02" to 17990.5, "02-03" to 17998.55)), lerTesouro("\uFEFF$arquivo\r\n".replace("\n", "\r\n"), pedido, d("01-01")))
        assertContains(assertFailsWith<IllegalStateException> { lerTesouro(arquivo.replace("PU Base", "Preco"), pedido, d("01-01")) }.message!!, "PU Base Manha")
        assertFailsWith<IllegalStateException> { lerTesouro(arquivo, setOf("Tesouro Selic|01/03/2050"), d("01-01")) }
    }
}
