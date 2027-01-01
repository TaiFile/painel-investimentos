package painel.unit

import org.junit.jupiter.api.Test
import painel.apoio.ativoFalso
import painel.apoio.compraDeTitulo
import painel.common.Classe
import painel.features.atualizacoes.service.ultimoHorario
import painel.features.corretora.dto.Negocio
import painel.features.corretora.service.NoPainel
import painel.features.corretora.service.casarNegocios
import painel.features.corretora.service.lerCorretora
import painel.features.operacoes.dto.TipoOperacao
import painel.infrastructure.DadosDoBanco
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import kotlin.test.assertEquals
import kotlin.test.assertNull

class CorretoraUnitTest {
    private fun d(s: String) = LocalDate.parse("2026-$s")
    private var n = 0
    private fun negocio(ticker: String, dia: String, quantidade: Double, valor: Double, tipo: TipoOperacao = TipoOperacao.COMPRA) = Negocio("${n++}", ticker, tipo, d(dia), quantidade, (valor * 100).toLong())
    private fun op(id: Int, ticker: String, dia: String, quantidade: Double, valor: Double, tipo: TipoOperacao = TipoOperacao.COMPRA) = NoPainel(id, ticker, tipo, d(dia), quantidade, (valor * 100).toLong())

    @Test
    fun `reconhece o que veio da B3 com a data da liquidação, mesmo partido em dois ou depois de um feriado`() {
        val r = casarNegocios(
            listOf(negocio("AAAA3", "10-27", 19.0, 190.0), negocio("AAAA3", "10-27", 1.0, 10.5), negocio("AAAA3", "10-30", 5.0, 50.0),
                negocio("BBBB11", "10-30", 4.0, 400.0), negocio("BBBB11", "11-03", 3.0, 300.0)),
            listOf(op(1, "AAAA3", "10-29", 20.0, 200.5), op(2, "AAAA3", "11-04", 5.0, 50.0), op(3, "BBBB11", "11-04", 4.0, 400.0), op(4, "BBBB11", "11-05", 3.0, 300.0)))
        assertEquals(listOf(listOf(1), listOf(2), listOf(3), listOf(4)), r.sortedBy { it.iguais.first() }.map { it.iguais })
        assertEquals(emptyList(), r.mapNotNull { it.nova })
    }

    @Test
    fun `o que falta entra com a data do negócio, somando as partes do dia`() {
        val r = casarNegocios(listOf(negocio("AAAA3", "12-30", 2.0, 20.0), negocio("AAAA3", "12-30", 1.0, 10.1)), listOf(op(1, "AAAA3", "12-10", 3.0, 30.1), op(2, "AAAA3", "12-30", 3.0, 30.1, TipoOperacao.VENDA))).single()
        assertEquals(emptyList(), r.iguais)
        assertEquals(listOf(d("12-30"), 3.0, 3010L), r.nova!!.let { listOf(it.data, it.quantidade, it.centavos) })
        assertEquals(2, r.transacoes.size)
    }

    @Test
    fun `lançamento à mão com preço arredondado é o mesmo, e com preço bem diferente também se for a única da semana`() {
        assertEquals(listOf(1), casarNegocios(listOf(negocio("AAAA3", "12-30", 7.0, 153.23)), listOf(op(1, "AAAA3", "12-30", 7.0, 153.93))).single().iguais)
    }

    @Test
    fun `duas compras iguais na semana são duas, e a parte que falta é lançada`() {
        val duas = casarNegocios(listOf(negocio("AAAA3", "12-28", 1.0, 10.0), negocio("AAAA3", "12-30", 1.0, 10.0)), listOf(op(1, "AAAA3", "12-30", 1.0, 10.0)))
        assertEquals(1, duas.count { it.nova != null })
        val parte = casarNegocios(listOf(negocio("AAAA3", "12-28", 10.0, 100.0)), listOf(op(1, "AAAA3", "12-28", 4.0, 40.0))).single()
        assertEquals(listOf(1), parte.iguais)
        assertEquals(listOf(6.0, 6000L), parte.nova!!.let { listOf(it.quantidade, it.centavos) })
    }

    @Test
    fun `lê ativos da bolsa, com o fracionário junto e sem opções`() {
        val hoje = d("12-31")
        val l = lerCorretora(DadosDoBanco(emptyList(), listOf(
            ativoFalso("AAAA3F", 2.0, "2026-12-30", compraDeTitulo("1", "BUY", 2.0, 20.0, "2026-12-29"), compraDeTitulo("2", "TAX", 1.0, 1.0, "2026-12-29"), compraDeTitulo("3", "SELL", 0.0, 1.0, "2026-12-29")),
            ativoFalso("AAAA3", 10.0, "2026-12-29"), ativoFalso("AAAAL300", 5.0, "2026-12-30"),
            ativoFalso("BBBB11", 1.0, "2026-12-30", subtipo = "REAL_ESTATE_FUND"), ativoFalso("CCCC11", 1.0, "2026-12-30", emissor = null))), hoje)
        assertEquals(listOf("AAAA3" to 12.0, "BBBB11" to 1.0, "CCCC11" to 1.0), l.posicoes.map { it.ticker to it.quantidade })
        assertEquals(listOf(Classe.ACAO, Classe.FUNDO_IMOBILIARIO, Classe.ETF), l.posicoes.map { it.classe })
        assertEquals(d("12-29"), l.posicoes.first().em)
        assertEquals(listOf("1" to "AAAA3"), l.negocios.map { it.transacao to it.ticker })
        assertNull(l.negocios.find { it.tipo == TipoOperacao.VENDA })
    }

    @Test
    fun `último horário que já passou, inclusive o perdido no fim de semana`() {
        val horarios = listOf(LocalTime.of(10, 30), LocalTime.of(18, 30))
        fun ultimo(agora: String, uteis: Boolean = true) = ultimoHorario(LocalDateTime.parse(agora), horarios, uteis).toString()
        assertEquals("2026-12-30T10:30", ultimo("2026-12-30T12:00:00"))
        assertEquals("2026-12-29T18:30", ultimo("2026-12-30T09:00:00"))
        assertEquals("2026-12-18T18:30", ultimo("2026-12-20T22:00:00"), "domingo: o de sexta")
        assertEquals("2026-12-20T18:30", ultimo("2026-12-20T22:00:00", uteis = false))
    }
}
