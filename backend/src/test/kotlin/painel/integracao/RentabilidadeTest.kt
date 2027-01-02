package painel.integracao

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import painel.apoio.Integracao
import painel.apoio.compraDeTitulo
import painel.apoio.contaFalsa
import painel.apoio.lancamento
import painel.apoio.tituloFalso
import painel.features.atualizacoes.service.AtualizacaoAutomatica
import java.time.Clock
import java.time.LocalDate
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class RentabilidadeTest : Integracao() {
    @Autowired lateinit var atualizacao: AtualizacaoAutomatica
    @Autowired lateinit var relogio: Clock
    private val hoje get() = LocalDate.now(relogio)
    private fun doTesouro() = internet.pedidos.count { "tesourotransparente" in it }

    @Test
    fun `sem investimentos não busca nada`() {
        assertEquals("""{"rentabilidade":null,"semPreco":[]}""", ler("/rentabilidade").toString())
        assertEquals(0, internet.pedidos.size)
    }

    @Test
    fun `título desde 12 meses atrás, sem o saldo em conta, e o job deixa o preço pronto`() {
        banco.ligado = true
        banco.contas = listOf(contaFalsa("c1", 9999.0, lancamento("r1", "Rendimentos", 0.25, "$hoje")))
        banco.investimentos = listOf(tituloFalso("t1", "LFT", 420.0, 3.0, "$hoje", lancamentos = listOf(compraDeTitulo("a", "BUY", 1.0, 135.0, "${hoje.minusDays(50)}"))))
        atualizacao.rodar(aoLigar = true)
        assertEquals(1, doTesouro())
        assertTrue(ler("/atualizacoes").path("tesouro").path("erro").isNull)

        val r = ler("/rentabilidade").path("rentabilidade")
        assertEquals("${hoje.minusMonths(12)}", r.path("datas").path(0).asString())
        assertEquals(420.0, r.path("vale").asDouble())
        // R$ 0,10 por dia: com 2 títulos no começo e 3 no fim, a compra não muda a rentabilidade.
        val dias = java.time.temporal.ChronoUnit.DAYS.between(hoje.minusMonths(12), hoje).toInt()
        assertEquals((139.9 / (100 + (400 - dias) / 10.0) - 1) * 100, r.path("carteira").toList().last().asDouble(), 0.05)
        assertEquals(r.path("datas").size(), r.path("cdi").size())

        atualizacao.rodar()
        assertEquals(1, doTesouro(), "o arquivo é grande: não baixa a toda hora")
        assertEquals(204, chamar("POST", "/investimentos/escolhas", mapOf("id" to "t1", "ligado" to false)).status)
        assertTrue(ler("/rentabilidade").path("rentabilidade").isNull)
    }

    @Test
    fun `Tesouro fora do ar é avisado, e a bolsa continua`() {
        internet.derrubar("tesourotransparente")
        chamar("POST", "/operacoes", compra + ("data" to "${hoje.minusDays(20)}"))
        banco.ligado = true
        banco.investimentos = listOf(tituloFalso("t1", "LFT", 420.0, 3.0, "$hoje", lancamentos = emptyList()))
        atualizacao.rodar(aoLigar = true)
        assertContains(ler("/atualizacoes").path("tesouro").path("erro").asString(), "Tesouro Nacional")
        val r = ler("/rentabilidade")
        assertEquals("""["Tesouro Selic 2031"]""", r.path("semPreco").toString())
        assertEquals("${hoje.minusDays(21)}", r.path("rentabilidade").path("datas").path(0).asString())
    }
}
