package painel.integracao

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import painel.apoio.Integracao
import painel.apoio.contaFalsa
import painel.apoio.lancamento
import painel.apoio.tituloFalso
import painel.features.atualizacoes.service.AtualizacaoAutomatica
import java.time.LocalDate
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertFalse

class InvestimentosTest : Integracao() {
    @Autowired lateinit var atualizacao: AtualizacaoAutomatica
    private fun escolher(id: String, ligado: Boolean) = chamar("POST", "/investimentos/escolhas", mapOf("id" to id, "ligado" to ligado)).status

    @Test
    fun `desligado sai de todas as contas e volta igual ao religar`() {
        val ontem = "${LocalDate.now().minusDays(20)}"
        chamar("POST", "/operacoes", compra + ("data" to ontem))
        chamar("POST", "/operacoes", compra + ("data" to ontem) + ("ticker" to "OUTR3"))
        chamar("POST", "/proventos", mapOf("data" to ontem, "ticker" to "OUTR3", "tipo" to "Dividendo", "valor" to 5))
        atualizacao.rodar(aoLigar = true)
        val rotas = listOf("/painel", "/ganhos", "/evolucao", "/meu-dia", "/comparacao?data=" + ler("/painel").path("data").asString())
        val antes = rotas.associateWith { ler(it).toString() }

        assertEquals(204, escolher("OUTR3", false))
        val painel = ler("/painel")
        assertEquals(listOf("TEST3"), painel.path("posicoes").textos("ticker"))
        assertEquals("""["OUTR3"]""", painel.path("desligados").toString())
        assertEquals(0.0, painel.path("proventos").asDouble())
        for (r in rotas - "/painel") assertFalse("OUTR3" in ler(r).toString(), r)
        assertEquals(100.0, ler("/ganhos").path("ganhos").path("colocado").asDouble())
        assertEquals(100.0, ler("/evolucao").path("colocado").toList().last().asDouble())
        assertFalse("OUTR3" in ler("/indices?periodo=1m").toString())
        assertEquals(100.0, ler("/ganhos?ticker=OUTR3").path("ganhos").path("colocado").asDouble(), "a página do ativo continua completa")
        // O saldo é conferido com tudo: vender um desligado continua valendo, e vender a mais continua proibido.
        assertEquals(400, chamar("POST", "/operacoes", compra + ("ticker" to "OUTR3") + ("data" to ontem) + ("tipo" to "venda") + ("quantidade" to 11)).status)
        assertEquals(listOf(true, false), ler("/investimentos").toList().sortedBy { it.path("id").asString() == "OUTR3" }.map { it.path("ligado").asBoolean() })

        assertEquals(204, escolher("OUTR3", true))
        for (r in rotas) assertEquals(antes[r], ler(r).toString(), r)
    }

    @Test
    fun `renda fixa também desliga, e continua desligada na próxima leitura`() {
        val hoje = LocalDate.now()
        banco.ligado = true
        banco.contas = listOf(contaFalsa("c1", 500.0, lancamento("r1", "Rendimentos", 0.25, "$hoje")))
        banco.investimentos = listOf(tituloFalso("t1", "LFT", 600.0, 0.03, "$hoje"))
        atualizacao.rodar(aoLigar = true)
        assertEquals(204, escolher("c1", false))
        atualizacao.rodar(aoLigar = true)
        assertEquals(600.0, ler("/renda-fixa").path("total").asDouble())
        assertEquals(mapOf("c1" to false, "t1" to true), ler("/investimentos").toList().associate { it.path("id").asString() to it.path("ligado").asBoolean() })
    }

    @Test
    fun `investimento desconhecido é recusado`() {
        val r = chamar("POST", "/investimentos/escolhas", mapOf("id" to "NADA3", "ligado" to false))
        assertEquals(400, r.status)
        assertContains(r.corpo.toString(), "id: ")
        assertEquals(400, chamar("POST", "/investimentos/escolhas", mapOf("id" to "NADA3")).status)
    }
}
