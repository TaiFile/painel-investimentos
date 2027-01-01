package painel.features.comparativo.service

import org.springframework.stereotype.Service
import painel.common.ErroDePedido
import painel.features.ativos.service.AtivosService
import painel.features.comparativo.dto.Comparativo
import painel.features.comparativo.dto.LinhaDoComparativo
import painel.features.indices.dto.Ponto
import painel.features.indices.service.IndicesService
import painel.features.indices.service.datasEntre
import painel.features.indices.service.rendimentoNoPeriodo
import painel.features.rendafixa.dto.TipoAplicacao
import painel.features.rendafixa.service.RendaFixaService
import painel.features.rendafixa.service.niveis
import java.time.Clock
import java.time.LocalDate

/** Até um ano, uma data por dia: o dia em que todos começam fica exato. */
private const val PONTOS = 370L
private const val ANOS = 10L

/** Quanto renderia o mesmo dinheiro em cada investimento da pessoa e em cada índice. As contas em reais ficam na página. */
@Service
class ComparativoService(private val ativos: AtivosService, private val rendaFixa: RendaFixaService, private val indices: IndicesService, private val relogio: Clock) {
    private class Opcao(val id: String, val nome: String, val detalhe: String, val pontos: List<Ponto>?)

    fun desde(pedido: LocalDate?): Comparativo {
        val hoje = LocalDate.now(relogio)
        val inicio = pedido ?: hoje.minusYears(1)
        if (inicio >= hoje || inicio < hoje.minusYears(ANOS)) throw ErroDePedido("desde: Escolha uma data dos últimos $ANOS anos, antes de hoje.")
        val datas = datasEntre(inicio, hoje, PONTOS)
        val daBolsa = ativos.emCarteira()
        val series = indices.mercado + daBolsa.map { indices.doAtivo(it.ticker, it.nome) }
        val lidas = series.zip(indices.pontos(series)).map { (s, g) -> Opcao(s.id, s.nome, s.detalhe, g?.dados) }
        val (doMercado, daCarteira) = lidas.take(indices.mercado.size) to lidas.drop(indices.mercado.size)
        val investimentos = daCarteira + daRendaFixa(lidas.first { it.id == indices.cdi.id }.pontos.orEmpty(), hoje)
        fun linhas(opcoes: List<Opcao>) = opcoes.mapNotNull { o -> linha(o, datas) }
        return Comparativo(datas, linhas(investimentos), linhas(doMercado), (investimentos + doMercado).filter { linha(it, datas) == null }.map { it.nome })
    }

    /** O saldo em conta fica de fora: o banco não informa quanto havia em cada dia. */
    private fun daRendaFixa(cdi: List<Ponto>, hoje: LocalDate): List<Opcao> {
        val h = rendaFixa.historico()
        val publicados = rendaFixa.precosDoTesouro()
        return h.aplicacoes.filter { it.tipo != TipoAplicacao.CONTA }.map { a ->
            val pontos = if (a.tipo == TipoAplicacao.COFRINHO) h.cofrinho(a, cdi, hoje)?.niveis() else publicados?.de(a) ?: h.precosLidos(a)
            // Com um ponto só ainda não há rendimento para comparar.
            Opcao(a.id, a.nome, a.instituicao, pontos?.takeIf { it.size > 1 })
        }
    }

    private fun linha(o: Opcao, datas: List<LocalDate>): LinhaDoComparativo? {
        val r = o.pontos?.takeIf { it.isNotEmpty() }?.let { rendimentoNoPeriodo(it, datas) } ?: return null
        return LinhaDoComparativo(o.id, o.nome, o.detalhe, o.pontos.last().data, r.valores.map { v -> v?.let { 1 + it / 100 } })
    }
}
