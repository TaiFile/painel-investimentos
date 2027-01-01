package painel.integracao

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import painel.apoio.Integracao
import painel.apoio.ativoFalso
import painel.apoio.compraDeTitulo
import painel.features.atualizacoes.service.AtualizacaoAutomatica
import painel.features.importacaob3.service.ImportacaoB3Service
import java.time.Clock
import java.time.LocalDate
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class CorretoraTest : Integracao() {
    @Autowired lateinit var atualizacao: AtualizacaoAutomatica
    @Autowired lateinit var relogio: Clock
    @Autowired lateinit var importacao: ImportacaoB3Service
    private val hoje get() = LocalDate.now(relogio)
    private fun operacoes() = ler("/operacoes").toList().map { "${it.path("ticker").asString()} ${it.path("tipo").asString()} ${it.path("quantidade").asDouble()} ${it.path("daCorretora").asBoolean()}" }.sorted()

    @Test
    fun `compra nova entra sozinha, com ativo novo e preço, e não repete nem volta depois de apagada`() {
        chamar("POST", "/operacoes", compra + ("data" to "${hoje.minusDays(8)}"))
        banco.ligado = true
        banco.investimentos = listOf(
            ativoFalso("TEST3", 13.0, "$hoje", compraDeTitulo("a", "BUY", 10.0, 100.0, "${hoje.minusDays(10)}"), compraDeTitulo("b", "BUY", 3.0, 33.0, "${hoje.minusDays(1)}")),
            ativoFalso("NOVO11", 2.0, "$hoje", compraDeTitulo("c", "BUY", 2.0, 50.0, "${hoje.minusDays(1)}"), tipo = "ETF"))
        repeat(2) { atualizacao.rodar(aoLigar = true) }
        assertEquals(listOf("NOVO11 compra 2.0 true", "TEST3 compra 10.0 false", "TEST3 compra 3.0 true"), operacoes())
        assertEquals(setOf("TEST3", "NOVO11"), ler("/painel").path("posicoes").toList().filter { !it.path("valor").isNull }.map { it.path("ticker").asString() }.toSet())
        assertEquals("[]", ler("/corretora/diferencas").toString())

        val id = ler("/operacoes").toList().first { it.path("ticker").asString() == "NOVO11" }.path("id").asInt()
        chamar("DELETE", "/operacoes/$id")
        atualizacao.rodar(aoLigar = true)
        assertEquals(listOf("TEST3 compra 10.0 false", "TEST3 compra 3.0 true"), operacoes())
        assertEquals("""[{"ticker":"NOVO11","noPainel":0.0,"naCorretora":2.0,"em":"$hoje"}]""", ler("/corretora/diferencas").toString())
    }

    @Test
    fun `importar a B3 depois não repete o que a corretora já trouxe`() {
        banco.ligado = true
        banco.investimentos = listOf(ativoFalso("TEST3", 10.0, "2026-01-08", compraDeTitulo("a", "BUY", 9.0, 90.0, "2026-01-07"), compraDeTitulo("b", "BUY", 1.0, 10.0, "2026-01-07")))
        atualizacao.rodar(aoLigar = true)
        val r = importacao.importar(listOf(listOf("Entrada/Saída", "Data", "Movimentação", "Produto", "Quantidade", "Valor da Operação"), listOf("Credito", "09/01/2026", "Transferência - Liquidação", "TEST3 - EMPRESA TESTE", 10.0, 100.0)))
        assertEquals(listOf(0, 1), listOf(r.novas, r.jaExistiam))
        assertEquals(listOf("TEST3 compra 10.0 true"), operacoes())
    }

    @Test
    fun `venda sem a compra conhecida fica de fora, e o resto da leitura continua`() {
        banco.ligado = true
        banco.investimentos = listOf(ativoFalso("TEST3", 5.0, "$hoje", compraDeTitulo("v", "SELL", 5.0, 60.0, "${hoje.minusDays(2)}")))
        atualizacao.rodar(aoLigar = true)
        assertEquals(emptyList(), operacoes())
        assertTrue(ler("/atualizacoes").path("rendimentos").path("erro").isNull)
        assertEquals(listOf("TEST3"), ler("/corretora/diferencas").textos("ticker"))
    }

    @Test
    fun `conferir de novo sem nada vencido não busca nada, e uma falha espera meia hora`() {
        banco.ligado = true
        atualizacao.rodar(aoLigar = true)
        repeat(3) { atualizacao.oQueVenceu() }
        assertEquals(1, banco.leituras)
        banco.erro = "fora do ar"
        atualizacao.rodar(aoLigar = true)
        atualizacao.oQueVenceu()
        assertEquals(2, banco.leituras)
    }
}
