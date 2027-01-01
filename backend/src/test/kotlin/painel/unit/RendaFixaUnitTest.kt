package painel.unit

import org.junit.jupiter.api.Test
import painel.apoio.contaFalsa
import painel.apoio.lancamento
import painel.apoio.tituloFalso
import painel.features.indices.dto.Ponto
import painel.features.rendafixa.dto.TipoAplicacao
import painel.features.rendafixa.dto.TipoLancamento
import painel.features.rendafixa.repository.LinhaAplicacao
import painel.features.rendafixa.repository.LinhaLancamento
import painel.features.rendafixa.repository.LinhaTaxa
import painel.features.rendafixa.repository.LinhaValor
import painel.features.rendafixa.service.DESDE_SEMPRE
import painel.features.rendafixa.service.lerRendaFixa
import painel.features.rendafixa.service.montarRendaFixa
import painel.infrastructure.DadosDoBanco
import java.time.LocalDate
import kotlin.test.assertEquals

class RendaFixaUnitTest {
    private fun d(s: String) = LocalDate.parse(s)
    private val hoje = d("2026-02-03")
    // 1% em cada um destes dias, para a conta ficar fácil.
    private val cdi = listOf("2026-01-29" to 100.0, "2026-01-30" to 101.0, "2026-02-02" to 102.01, "2026-02-03" to 103.0301).map { Ponto(d(it.first), it.second) }
    private fun montar(dados: DadosDoBanco, conferidos: List<LinhaValor> = emptyList(), vararg taxas: LinhaTaxa) = lerRendaFixa(dados, hoje).let { l ->
        montarRendaFixa(true, l.aplicacoes, l.valores, l.lancamentos, conferidos, cdi, hoje, taxas = taxas.toList())
    }
    private fun taxa(percentual: Double, desde: LocalDate = DESDE_SEMPRE, limite: Long? = null) = LinhaTaxa("cofrinho:c:Casa Nova", desde, percentual, limite)
    private val cofrinho = DadosDoBanco(listOf(contaFalsa("c", 5.0,
        lancamento("a", "Dinheiro reservado Cofrinho Casa Nova", -100.0, "2026-01-29"),
        lancamento("b", "Dinheiro reservado Cofrinho Casa Nova", -50.0, "2026-01-30"),
        lancamento("c", "Dinheiro retirado Cofrinho Casa Nova", 20.0, "2026-02-02"))), emptyList())

    @Test
    fun `cofrinho rende só nos dias úteis, e o depósito começa a render no dia seguinte`() {
        val r = montar(cofrinho)
        val c = r.aplicacoes.single() // a conta nunca rendeu e fica de fora
        assertEquals("Cofrinho Casa Nova", c.nome)
        // 100 → 101 + 50 = 151 → 152,51 − 20 = 132,51 → 133,8351
        assertEquals(133.84, c.valor)
        assertEquals(listOf(1.33, 2.84, 3.84), listOf(c.ganhoDia, c.ganhoMes, c.ganhoTotal))
        assertEquals(listOf("2026-01" to 1.0, "2026-02" to 2.84), r.meses.map { it.mes to it.valor })
    }

    @Test
    fun `valor conferido troca o saldo, já inclui o que entrou no dia e mantém os ganhos de antes`() {
        val c = montar(cofrinho, listOf(LinhaValor("cofrinho:c:Casa Nova", d("2026-02-02"), 20_000, null)), taxa(120.0)).aplicacoes.single()
        // 1,20 + 1,8144 antes; depois, 200 → 202,40
        assertEquals(listOf(202.4, 5.41), listOf(c.valor, c.ganhoTotal))
        assertEquals(listOf(d("2026-02-02"), d("2026-01-29")), listOf(c.conferidoEm, c.desde))
    }

    @Test
    fun `sem taxa informada supõe 100%, e a informada vale desde o começo`() {
        assertEquals(100.0 to 0, montar(cofrinho).aplicacoes.single().let { it.percentualCdi to it.taxas.size })
        val c = montar(cofrinho, emptyList(), taxa(200.0)).aplicacoes.single()
        // 100 → 102 + 50 = 152 → 155,04 − 20 = 135,04 → 137,7408
        assertEquals(listOf(137.74, 7.74, 200.0), listOf(c.valor, c.ganhoTotal, c.percentualCdi))
        assertEquals(null, c.taxas.single().desde)
    }

    @Test
    fun `cada taxa vale a partir da sua data, e a que ainda não começou não muda nada`() {
        val c = montar(cofrinho, emptyList(), taxa(200.0), taxa(0.0, d("2026-02-02")), taxa(300.0, d("2026-02-04"))).aplicacoes.single()
        assertEquals(listOf(132.0, 2.0, 0.0), listOf(c.valor, c.ganhoTotal, c.percentualCdi))
        assertEquals(listOf(null, d("2026-02-02"), d("2026-02-04")), c.taxas.map { it.desde })
    }

    @Test
    fun `o que passa do limite da taxa rende 100%`() {
        // 50 a 200% e o resto a 100%: 1,50 + 2,015 + 1,83515
        val c = montar(cofrinho, emptyList(), taxa(200.0, limite = 5_000)).aplicacoes.single()
        assertEquals(5.35, c.ganhoTotal)
        assertEquals(50.0, c.taxas.single().limite)
    }

    @Test
    fun `retirada maior que os depósitos conhecidos não deixa o cofrinho negativo`() {
        val dados = DadosDoBanco(listOf(contaFalsa("c", 5.0, lancamento("a", "Dinheiro retirado Cofrinho X", 20.0, "2026-01-30"))), emptyList())
        assertEquals(0.0, montar(dados).aplicacoes.single().valor)
    }

    @Test
    fun `título - comprar mais não conta como ganho`() {
        val a = LinhaAplicacao("t", TipoAplicacao.TITULO, "X", "T")
        val valores = listOf(LinhaValor("t", d("2026-02-01"), 10_000, 1.0), LinhaValor("t", d("2026-02-02"), 20_200, 2.0))
        val t = montarRendaFixa(true, listOf(a), valores, emptyList(), emptyList(), emptyList(), hoje).aplicacoes.single()
        assertEquals(listOf(202.0, 1.0), listOf(t.valor, t.ganhoTotal))
        assertEquals(d("2026-02-01"), t.desde)
    }

    @Test
    fun `título com preço do Tesouro - rende por dia desde antes da primeira leitura`() {
        val a = LinhaAplicacao("t", TipoAplicacao.TITULO, "X", "Tesouro Selic 2031", historicoDesde = d("2025-12-30"))
        val precos = listOf("2025-12-30" to 100.0, "2025-12-31" to 110.0, "2026-02-02" to 121.0).map { Ponto(d(it.first), it.second) }
        val compra = LinhaLancamento("c", "t", d("2026-02-02"), TipoLancamento.DEPOSITO, 12_100, 1.0)
        fun montar(lancamentos: List<LinhaLancamento>, quantidade: Double) = montarRendaFixa(true, listOf(a), listOf(LinhaValor("t", d("2026-02-02"), (quantidade * 12_100).toLong(), quantidade)),
            lancamentos, emptyList(), emptyList(), hoje, mapOf("t" to precos)).aplicacoes.single()

        val t = montar(listOf(compra), 2.0)
        assertEquals(d("2026-02-02"), t.dia)
        assertEquals(listOf(11.0, 11.0, 11.0, 21.0), listOf(t.ganhoDia, t.ganhoMes, t.ganhoAno, t.ganhoTotal))
        // Em fevereiro, R$ 11 sobre os R$ 110 que havia mais os R$ 121 da compra.
        assertEquals(listOf(4.76, 15.24), t.pct!!.let { listOf(it.dia, it.total) }.map { Math.round(it * 100) / 100.0 })
        assertEquals(listOf(10.0, 11.0), t.dias.map { it.valor })
        assertEquals(d("2026-02-01"), montar(listOf(compra), 1.0).desde, "comprado há pouco: conta da véspera da compra")
    }

    @Test
    fun `nomes e taxas dos títulos em português`() {
        val l = lerRendaFixa(DadosDoBanco(emptyList(), listOf(
            tituloFalso("1", "LFT", 10.0, 1.0, "2026-02-02", """"rate":0.08,"rateType":"SELIC""""),
            tituloFalso("2", "NTNB PRINC", 10.0, 1.0, "2026-02-02", """"rate":5.98,"rateType":"IPCA""""),
            tituloFalso("3", "CDB BANCO X", 10.0, 1.0, "2026-02-02", """"rate":110,"rateType":"CDI""""),
            tituloFalso("4", "LTN", 0.0, 1.0, "2026-02-02"))), hoje)
        assertEquals(listOf("Tesouro Selic 2031" to "Selic + 0,08% ao ano", "Tesouro IPCA+ 2031" to "IPCA + 5,98% ao ano", "CDB BANCO X" to "110,00% do CDI"), l.aplicacoes.map { it.nome to it.taxa })
    }
}
