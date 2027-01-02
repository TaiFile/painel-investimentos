package painel.integracao

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import painel.apoio.Integracao
import painel.apoio.YAHOO_VAZIO
import painel.apoio.contaFalsa
import painel.apoio.lancamento
import painel.apoio.yahoo
import painel.features.atualizacoes.service.AtualizacaoAutomatica
import java.time.Clock
import java.time.LocalDate
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class AtualizacaoAutomaticaTest : Integracao() {
    @Autowired lateinit var atualizacao: AtualizacaoAutomatica
    @Autowired lateinit var relogio: Clock
    private val hoje get() = LocalDate.now(relogio)
    private fun atualizacoes() = ler("/atualizacoes")
    private fun proventos() = ler("/proventos").toList().map { "${it.path("data").asString()} ${it.path("ticker").asString()} ${it.path("tipo").asString()} ${it.path("valor").asDouble()}" }

    @Test
    fun `carteira vazia não busca nada`() {
        atualizacao.rodar()
        assertEquals(0, internet.pedidos.size)
        assertEquals("""{"precos":null,"rendimentos":null,"tesouro":null,"rendimentosLigados":false,"claude":null}""", atualizacoes().toString())
    }

    @Test
    fun `grava o preço do dia, troca pelo mais novo e mantém o resumo do Claude`() {
        chamar("POST", "/operacoes", compra)
        internet.trocar("TEST3", yahoo(19.0, 20.0))
        internet.trocar("BVSP", yahoo(100.0, 101.0))
        atualizacao.rodar()
        ler("/painel").let {
            assertEquals("$hoje", it.path("data").asString())
            assertEquals(listOf(200.0, 10.0, 1.0), listOf("valor", "diaValor", "ibovespaPct").map { c -> Math.round(it.path(c).asDouble() * 100) / 100.0 })
        }
        db.sql("""UPDATE fechamentos SET resumo = '{"destaques":[{"titulo":"T","texto":"X"}]}'""").update()
        internet.trocar("TEST3", yahoo(19.0, 21.0)) // uma hora depois
        atualizacao.rodar()
        ler("/painel").let {
            assertEquals(210.0, it.path("valor").asDouble())
            assertEquals("T", it.path("resumo").path("destaques").path(0).path("titulo").asString())
            assertEquals(1, it.path("datas").size())
        }
        assertTrue(atualizacoes().path("precos").path("erro").isNull)
    }

    @Test
    fun `recupera os pregões que faltaram com o computador desligado`() {
        chamar("POST", "/operacoes", compra)
        chamar("POST", "/fechamentos", mapOf("data" to "${hoje.minusDays(3)}", "cotacoes" to listOf(mapOf("ticker" to "TEST3", "preco" to 9))))
        internet.trocar("TEST3", yahoo(8.0, 9.0, 10.0, null, 12.0))
        atualizacao.rodar()
        assertEquals(listOf(3L, 2L, 0L).map { "${hoje.minusDays(it)}" }, ler("/painel").path("datas").toList().map { it.asString() })
    }

    @Test
    fun `um ativo sem preço é avisado, e os outros são gravados`() {
        chamar("POST", "/operacoes", compra)
        chamar("POST", "/operacoes", compra + ("ticker" to "SEMP3"))
        internet.trocar("SEMP3", YAHOO_VAZIO)
        atualizacao.rodar()
        assertContains(atualizacoes().path("precos").path("erro").asString(), "SEMP3")
        assertEquals(1997.5, ler("/painel").path("valor").asDouble())
    }

    @Test
    fun `rendimentos entram uma vez só, inclusive os já lançados, e os apagados não voltam`() {
        chamar("POST", "/operacoes", compra)
        chamar("POST", "/proventos", mapOf("data" to "2026-01-20", "ticker" to "TEST3", "tipo" to "Dividendo", "valor" to 5))
        banco.ligado = true
        banco.contas = listOf(contaFalsa("c1", 10.0,
            lancamento("a", "DIVIDENDOS DE CLIENTES TEST3 S/ 10", 5.0, "2026-01-21"), // o que já estava, um dia depois
            lancamento("b", "RENDIMENTOS DE CLIENTES TEST3 S/ 10", 2.5, "2026-01-22"),
            lancamento("c", "RENDIMENTOS DE CLIENTES NADA3 S/ 10", 9.0, "2026-01-22"),
        ))
        atualizacao.rodar()
        assertEquals(setOf("2026-01-20 TEST3 Dividendo 5.0", "2026-01-22 TEST3 Rendimento 2.5"), proventos().toSet())
        val id = ler("/proventos").toList().first { it.path("valor").asDouble() == 2.5 }.path("id").asInt()
        chamar("DELETE", "/proventos/$id")
        db.sql("UPDATE atualizacoes_automaticas SET deu_certo_em = now() - interval '7 hours'").update()
        atualizacao.rodar()
        assertEquals(listOf("2026-01-20 TEST3 Dividendo 5.0"), proventos())
        assertEquals(2, banco.leituras)
    }

    @Test
    fun `não lê o banco a toda hora, mas tenta de novo se falhar e sempre ao ligar`() {
        banco.ligado = true
        banco.erro = "A Pluggy recusou as chaves."
        atualizacao.rodar()
        assertEquals("A Pluggy recusou as chaves.", atualizacoes().path("rendimentos").path("erro").asString())
        banco.erro = null
        repeat(2) { atualizacao.rodar() }
        assertEquals(2, banco.leituras)
        atualizacao.rodar(aoLigar = true)
        assertEquals(3, banco.leituras)
        assertTrue(atualizacoes().path("rendimentos").path("erro").isNull)
        assertFalse(atualizacoes().path("rendimentos").path("em").isNull)
    }

    @Test
    fun `sem as chaves, o banco não é lido`() {
        atualizacao.rodar()
        assertEquals(0, banco.leituras)
    }
}
