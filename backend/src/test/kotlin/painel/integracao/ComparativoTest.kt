package painel.integracao

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import painel.apoio.Integracao
import painel.apoio.contaFalsa
import painel.apoio.lancamento
import painel.apoio.tituloFalso
import painel.features.atualizacoes.service.AtualizacaoAutomatica
import tools.jackson.databind.JsonNode
import java.time.Clock
import java.time.LocalDate
import kotlin.math.pow
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class ComparativoTest : Integracao() {
    @Autowired lateinit var atualizacao: AtualizacaoAutomatica
    @Autowired lateinit var relogio: Clock
    private val hoje get() = LocalDate.now(relogio)
    private fun JsonNode.linha(nome: String) = (path("investimentos").toList() + path("indices").toList()).single { it.path("nome").asString() == nome }
    private fun JsonNode.final() = path("niveis").toList().last { !it.isNull }.asDouble()

    @Test
    fun `traz os investimentos da pessoa e os índices nas mesmas datas`() {
        chamar("POST", "/operacoes", compra + ("data" to "${hoje.minusDays(20)}"))
        banco.ligado = true
        banco.contas = listOf(contaFalsa("c1", 500.0, lancamento("r1", "Rendimentos", 0.25, "$hoje"), lancamento("d1", "Dinheiro reservado Cofrinho Viagem", -1000.0, "${hoje.minusDays(10)}"),
            lancamento("d2", "Dinheiro reservado Cofrinho Viagem", -3000.0, "${hoje.minusDays(5)}")))
        banco.investimentos = listOf(tituloFalso("t1", "LFT", 420.0, 3.0, "$hoje"), tituloFalso("t2", "CDB BANCO X", 90.0, 1.0, "$hoje"))
        atualizacao.rodar(aoLigar = true)

        val r = ler("/comparativo?desde=${hoje.minusDays(30)}")
        assertEquals(31, r.path("datas").size())
        assertEquals("${hoje.minusDays(30)}", r.path("datas").path(0).asString())
        // O saldo em conta fica de fora. O CDB só tem uma leitura.
        assertEquals(setOf(compra["ticker"], "Tesouro Selic 2031", "Cofrinho Viagem"), r.path("investimentos").textos("nome").toSet())
        assertEquals(listOf("CDB BANCO X"), r.path("semDados").toList().map { it.asString() })
        assertContains(r.path("indices").textos("id"), "ibovespa")

        // O cofrinho rende como o CDI desde que existe; depositar no meio não muda.
        val viagem = r.linha("Cofrinho Viagem")
        assertEquals(20, viagem.path("niveis").toList().indexOfFirst { !it.isNull })
        assertEquals(1.0005.pow(10), viagem.final(), 1e-6)
        assertEquals(1.0005.pow(30), r.linha("CDI").final(), 1e-6)
        assertEquals(139.9 / 137.0, r.linha("Tesouro Selic 2031").final(), 2e-3)
    }

    @Test
    fun `desligado não aparece, e fonte fora do ar é avisada`() {
        internet.derrubar("BVSP")
        chamar("POST", "/operacoes", compra + ("data" to "${hoje.minusDays(20)}"))
        chamar("POST", "/investimentos/escolhas", mapOf("id" to compra["ticker"], "ligado" to false))
        val r = ler("/comparativo")
        assertEquals(0, r.path("investimentos").size())
        assertEquals("""["Ibovespa"]""", r.path("semDados").toString())
        assertTrue(r.path("datas").size() in 365..371)
    }

    @Test
    fun `recusa data de hoje em diante ou de mais de 10 anos`() {
        for (d in listOf(hoje, hoje.minusYears(11))) assertContains(chamar("GET", "/comparativo?desde=$d").also { assertEquals(400, it.status) }.corpo.toString(), "desde")
    }
}
