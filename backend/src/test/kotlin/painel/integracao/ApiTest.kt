package painel.integracao

import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.core.io.ClassPathResource
import painel.apoio.Integracao
import painel.features.importacaob3.service.ImportacaoB3Service
import java.net.Socket
import java.util.concurrent.CompletableFuture
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class ApiTest : Integracao() {
    @Autowired lateinit var importacao: ImportacaoB3Service

    private fun erro(caminho: String, corpo: Any): String = chamar("POST", caminho, corpo).let { assertEquals(400, it.status); it.corpo.path("erro").asString() }
    private fun fechar(data: String, preco: Number, anterior: Number?, ticker: String = "TEST3", ibovespa: Double = 0.5) = chamar("POST", "/fechamentos",
        mapOf("data" to data, "ibovespaPct" to ibovespa, "cotacoes" to listOf(mapOf("ticker" to ticker, "preco" to preco) + (anterior?.let { mapOf("precoAnterior" to it) } ?: emptyMap()))))

    @Test
    fun `registra, lista e exclui operação`() {
        val r = chamar("POST", "/operacoes", compra)
        assertEquals(201, r.status)
        val id = r.corpo.path("id").asInt()
        assertEquals("""[{"id":$id,"data":"2026-01-05","ticker":"TEST3","tipo":"compra","quantidade":10.0,"valor":100.0,"daCorretora":false}]""", ler("/operacoes").toString())
        assertEquals(204, chamar("DELETE", "/operacoes/$id").status)
        assertEquals(0, ler("/operacoes").size())
    }

    @Test
    fun `devolve 400 com motivo claro e não grava nada`() {
        chamar("POST", "/operacoes", compra)
        assertContains(erro("/operacoes", compra), "Já existe um lançamento igual")
        assertContains(erro("/operacoes", compra + ("tipo" to "venda") + ("quantidade" to 11)), "só havia 10 ")
        assertContains(erro("/operacoes", compra - "nome" + ("ticker" to "NOVO3")), "Informe também o nome")
        assertContains(erro("/operacoes", "{quebrado"), "JSON válido")
        assertEquals(listOf(400, 400), listOf("/operacoes/999", "/operacoes/abc").map { chamar("DELETE", it).status })
        assertEquals(1, ler("/operacoes").size())
    }

    @ParameterizedTest
    @CsvSource("ticker, PETROBRAS", "data, 2999-01-01", "data, 2026-02-30", "quantidade, 0", "quantidade,", "precoUnitario, -1", "tipo, troca", "classe, nada", "nome, x")
    fun `recusa campo inválido e diz qual é`(campo: String, valor: String?) =
        assertContains(erro("/operacoes", compra + (campo to (valor?.toDoubleOrNull() ?: valor))), Regex("^$campo: "))

    @Test
    fun `aceita o código em minúsculas e com espaço`() {
        chamar("POST", "/operacoes", compra + ("ticker" to " test3 "))
        assertEquals("TEST3", ler("/operacoes").path(0).path("ticker").asString())
    }

    @Test
    fun `texto não vale como número`() { assertContains(erro("/operacoes", compra + ("quantidade" to "10")), Regex("^quantidade: ")) }

    @Test
    fun `preço médio, venda parcial, exclusão que deixaria saldo negativo`() {
        val id = chamar("POST", "/operacoes", compra).corpo.path("id").asInt()
        chamar("POST", "/operacoes", compra + ("data" to "2026-01-06") + ("precoUnitario" to 20))
        chamar("POST", "/operacoes", compra + ("data" to "2026-01-07") + ("tipo" to "venda") + ("quantidade" to 15) + ("precoUnitario" to 18))
        fechar("2026-01-08", 16, 15)
        val p = ler("/painel")
        val x = p.path("posicoes").path(0)
        assertEquals(listOf(5.0, 15.0), listOf(x.path("quantidade").asDouble(), x.path("precoMedio").asDouble()))
        assertEquals(listOf(45.0, 80.0, 5.0, 5.0), listOf("lucroRealizado", "valor", "resultado", "diaValor").map { p.path(it).asDouble() })
        assertContains(chamar("DELETE", "/operacoes/$id").corpo.path("erro").asString(), "só havia 10 ")
        assertEquals(3, ler("/operacoes").size())
    }

    @Test
    fun `fechamento alimenta o painel, o histórico e a página do ativo`() {
        chamar("POST", "/operacoes", compra)
        assertEquals(201, fechar("2026-01-06", 11, 10).status)
        fechar("2026-01-07", 12, 11)
        fechar("2026-01-07", 13, 11) // corrige o mesmo dia
        val p = ler("/painel")
        assertEquals("2026-01-07", p.path("data").asString())
        assertEquals(listOf(130.0, 30.0, 20.0, 0.5), listOf("valor", "resultado", "diaValor", "ibovespaPct").map { p.path(it).asDouble() })
        assertEquals(listOf(110.0, 130.0), p.path("historico").toList().map { it.path("valor").asDouble() })
        assertEquals(110.0, ler("/painel?data=2026-01-06").path("valor").asDouble())
        assertEquals(listOf(400, 400), listOf("2026-01-01", "ontem").map { chamar("GET", "/painel?data=$it").status })
        assertEquals(2, ler("/ativos/test3").path("precos").size())
        assertEquals(400, chamar("GET", "/ativos/NADA3").status)
    }

    @Test
    fun `aporte não conta como rentabilidade no histórico`() {
        chamar("POST", "/operacoes", compra)
        fechar("2026-01-08", 10, 10, ibovespa = 1.0)
        chamar("POST", "/operacoes", compra + ("data" to "2026-01-09") + ("quantidade" to 90))
        fechar("2026-01-09", 11, 10, ibovespa = -1.0)
        val h = ler("/painel").path("historico")
        assertEquals(listOf(100.0, 1100.0), h.toList().map { it.path("valor").asDouble() })
        assertEquals(listOf(0.0, 10.0), h.toList().map { it.path("diaPct").asDouble() })
    }

    @Test
    fun `recusa fechamento com ativo repetido, link perigoso ou texto longo demais`() {
        chamar("POST", "/operacoes", compra)
        val cotacao = mapOf("ticker" to "TEST3", "preco" to 10)
        val base = mapOf("data" to "2026-01-05", "cotacoes" to listOf(cotacao))
        fun resumo(vararg r: Pair<String, Any>) = base + ("resumo" to mapOf("destaques" to emptyList<Any>()) + r)
        assertContains(erro("/fechamentos", base + ("cotacoes" to listOf(cotacao, cotacao + ("ticker" to "test3")))), "repetido")
        assertContains(erro("/fechamentos", base + ("cotacoes" to listOf(cotacao + ("preco" to 0)))), "cotacoes[0].preco")
        assertContains(erro("/fechamentos", resumo("fontes" to listOf(mapOf("titulo" to "x", "url" to "javascript:alert(1)")))), "https://")
        assertContains(erro("/fechamentos", resumo("fiqueDeOlho" to listOf("x".repeat(301)))), "fiqueDeOlho")
        assertEquals(201, chamar("POST", "/fechamentos", resumo("fontes" to listOf(mapOf("titulo" to "x", "url" to "https://b3.com.br")))).status)
    }

    @Test
    fun `proventos - registra, recusa repetido, soma e exclui`() {
        chamar("POST", "/operacoes", compra)
        val provento = mapOf("data" to "2026-01-10", "ticker" to "TEST3", "tipo" to "Dividendo", "valor" to 1.23)
        val p = chamar("POST", "/proventos", provento)
        assertEquals(201, p.status)
        assertContains(erro("/proventos", provento), "já está registrado")
        assertEquals(1.23, ler("/painel").path("proventos").asDouble())
        assertEquals(204, chamar("DELETE", "/proventos/${p.corpo.path("id").asInt()}").status)
        assertEquals(0, ler("/proventos").size())
    }

    @Test
    fun `importa o extrato da B3 e não duplica ao repetir`() {
        val extrato = ClassPathResource("extrato-ficticio.xlsx").contentAsByteArray
        fun importar() = chamar("POST", "/importacao-b3", extrato).corpo.let { it.path("novas").asInt() to it.path("jaExistiam").asInt() }
        assertEquals(5 to 0, importar())
        assertEquals(0 to 5, importar())
        val p = ler("/painel")
        assertEquals(setOf(Triple("EXMP3", 15.0, 35.0), Triple("FICT11", 6.0, 95.0)),
            p.path("posicoes").toList().map { Triple(it.path("ticker").asString(), it.path("quantidade").asDouble(), it.path("precoMedio").asDouble()) }.toSet())
        assertEquals(5.0, p.path("lucroRealizado").asDouble())
        assertContains(erro("/importacao-b3", "não é planilha".toByteArray()), "Não consegui abrir")
    }

    @Test
    fun `importação reconhece o que foi lançado à mão e linhas iguais no mesmo arquivo`() {
        chamar("POST", "/operacoes", compra)
        val linhas = listOf<List<Any?>>(
            listOf("Entrada/Saída", "Data", "Movimentação", "Produto", "Instituição", "Quantidade", "Preço unitário", "Valor da Operação"),
            listOf("Credito", "07/01/2026", "Transferência - Liquidação", "TEST3 - Empresa Teste", "X", 10.0, 10.0, 100.0),
            listOf("Credito", "08/01/2026", "Transferência - Liquidação", "ABCD11 - FUNDO DE INDICE", "X", 1.0, 50.0, 50.0),
            listOf("Credito", "08/01/2026", "Transferência - Liquidação", "ABCD11 - FUNDO DE INDICE", "X", 1.0, 50.0, 50.0),
            listOf("Credito", "09/01/2026", "Rendimento", "ABCD11 - FUNDO DE INDICE", "X", 2.0, 1.0, 2.0),
            listOf("Credito", "09/01/2026", "Compra", "Tesouro Selic 2031", "X", 1.0, 100.0, 100.0),
        )
        assertEquals(Triple(3, 1, 1), importacao.importar(linhas).let { Triple(it.novas, it.jaExistiam, it.ignoradas.size) })
        assertEquals(Triple(0, 4, 1), importacao.importar(linhas).let { Triple(it.novas, it.jaExistiam, it.ignoradas.size) })
        assertEquals("ETF", ler("/ativos/ABCD11").path("classe").asString())
    }

    @Test
    fun `duas vendas ao mesmo tempo não furam o saldo`() {
        chamar("POST", "/operacoes", compra)
        val vendas = listOf(11, 12).map { preco ->
            CompletableFuture.supplyAsync { chamar("POST", "/operacoes", compra + ("data" to "2026-01-06") + ("tipo" to "venda") + ("quantidade" to 8) + ("precoUnitario" to preco)).status }
        }
        assertEquals(listOf(201, 400), vendas.map { it.join() }.sorted())
    }

    @Test
    fun `só aceita acesso deste computador e recusa pedido grande`() {
        // Direto no soquete: o cliente HTTP do Java não deixa trocar o Host.
        fun status(vararg cabecalhos: String) = Socket("127.0.0.1", porta).use { s ->
            s.getOutputStream().write(("GET /api/painel HTTP/1.1\r\n${cabecalhos.joinToString("") { "$it\r\n" }}Connection: close\r\n\r\n").toByteArray())
            s.getInputStream().bufferedReader().readLine().split(" ")[1].toInt()
        }
        assertEquals(200, status("Host: localhost:$porta"))
        assertEquals(403, status("Host: site-malicioso.com"))
        assertEquals(403, status("Host: localhost.site-malicioso.com"))
        assertEquals(403, status("Host: localhost:$porta", "Origin: https://site-malicioso.com"))
        assertEquals(411, status("Host: localhost:$porta", "Transfer-Encoding: chunked"))
        assertEquals(413, status("Host: localhost:$porta", "Content-Length: 300000"))
    }

    @Test
    fun `saúde e rota inexistente`() {
        assertTrue(ler("/saude").path("ok").asBoolean())
        for ((metodo, caminho) in listOf("GET" to "/nada", "PUT" to "/operacoes", "GET" to "/metas")) {
            chamar(metodo, caminho).let { assertEquals(404, it.status); assertEquals("Endereço não encontrado.", it.corpo.path("erro").asString()) }
        }
    }
}
