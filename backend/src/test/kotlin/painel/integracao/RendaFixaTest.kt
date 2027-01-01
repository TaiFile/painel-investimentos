package painel.integracao

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import painel.apoio.Integracao
import painel.apoio.contaFalsa
import painel.apoio.lancamento
import painel.apoio.tituloFalso
import painel.features.atualizacoes.service.AtualizacaoAutomatica
import java.time.Clock
import java.time.LocalDate
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class RendaFixaTest : Integracao() {
    @Autowired lateinit var atualizacao: AtualizacaoAutomatica
    @Autowired lateinit var relogio: Clock
    private val hoje get() = LocalDate.now(relogio)
    private fun aplicacao(tipo: String) = ler("/renda-fixa").path("aplicacoes").toList().single { it.path("tipo").asString() == tipo }

    @Test
    fun `sem as chaves, a página sabe que está desligada`() {
        val r = ler("/renda-fixa")
        assertFalse(r.path("ligada").asBoolean())
        assertEquals(0, r.path("aplicacoes").size())
        assertEquals(0, internet.pedidos.size)
    }

    @Test
    fun `lê o banco, repete sem duplicar e corrige o cofrinho`() {
        banco.ligado = true
        banco.contas = listOf(
            contaFalsa("c1", 500.0, lancamento("r1", "Rendimentos", 0.25, "$hoje"), lancamento("d1", "Dinheiro reservado Cofrinho Viagem", -1000.0, "${hoje.minusDays(10)}")),
            contaFalsa("c2", 70.0, lancamento("x", "Pix recebido Fulano", 70.0, "$hoje")))
        banco.investimentos = listOf(tituloFalso("t1", "LFT", 600.0, 0.03, "$hoje"), tituloFalso("t2", "EXMP3", 90.0, 1.0, "$hoje", tipo = "EQUITY"))
        repeat(2) { atualizacao.rodar(aoLigar = true) }

        val r = ler("/renda-fixa")
        assertEquals(setOf("titulo", "conta", "cofrinho"), r.path("aplicacoes").textos("tipo").toSet())
        assertEquals(0.25, aplicacao("conta").path("ganhoTotal").asDouble())
        val cofrinho = aplicacao("cofrinho")
        assertEquals(1005.01, cofrinho.path("valor").asDouble(), 0.011) // 10 dias a 0,05%
        assertTrue(cofrinho.path("conferidoEm").isNull)

        val corrigir = mapOf("aplicacao" to cofrinho.path("id").asString(), "valor" to 2000, "percentualCdi" to 120)
        assertEquals(204, chamar("POST", "/renda-fixa/conferidos", corrigir).status)
        atualizacao.rodar(aoLigar = true) // a próxima leitura não desfaz a correção
        aplicacao("cofrinho").let { assertEquals(listOf(2000.0, 120.0), listOf(it.path("valor").asDouble(), it.path("percentualCdi").asDouble())) }
        for (errado in listOf(corrigir + ("aplicacao" to "c1"), corrigir + ("valor" to -1), corrigir + ("percentualCdi" to 999)))
            assertEquals(400, chamar("POST", "/renda-fixa/conferidos", errado).status, "$errado")

        banco.investimentos = emptyList() // resgatou
        atualizacao.rodar(aoLigar = true)
        assertEquals(setOf("conta", "cofrinho"), ler("/renda-fixa").path("aplicacoes").textos("tipo").toSet())
    }
}
