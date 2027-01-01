package painel.features.evolucao.service

import org.springframework.stereotype.Service
import painel.common.ErroDePedido
import painel.features.ativos.repository.AtivosRepository
import painel.features.carteira.repository.CarteiraRepository
import painel.features.evolucao.dto.Evolucao
import painel.features.evolucao.dto.PrecosDoAtivo
import painel.features.evolucao.dto.RespostaGanhos
import painel.features.indices.service.IndicesService
import painel.features.indices.service.Periodo
import painel.features.indices.service.datasEntre
import painel.features.indices.service.nivelEm
import painel.features.proventos.repository.ProventosRepository
import java.time.Clock
import java.time.LocalDate

@Service
class EvolucaoService(
    private val carteira: CarteiraRepository, private val ativos: AtivosRepository, private val proventos: ProventosRepository,
    private val indices: IndicesService, private val relogio: Clock,
) {
    private val hoje get() = LocalDate.now(relogio)

    /** A carteira toda ou, com [ticker], um ativo só. [periodo] null é desde a primeira compra. */
    fun evoluir(periodo: Periodo?, ticker: String?, comparar: String?): Evolucao {
        val indice = comparar?.let { indices.doMercado(it) ?: throw ErroDePedido("comparar: Não conheço o índice $it.") }
        val codigo = ticker?.let(::cadastrado)
        val operacoes = operacoesDe(codigo)
        val primeira = operacoes.firstOrNull()?.data ?: return Evolucao(emptyList(), emptyList(), emptyList(), null, emptyList())
        val inicio = maxOf(primeira, periodo?.let { hoje.minusMonths(it.meses) } ?: primeira)
        val tickers = operacoes.map { it.ticker }.distinct()
        val series = tickers.map(indices::semAjuste) + listOfNotNull(indice)
        val respostas = indices.pontos(series).map { it?.dados }
        val precos = tickers.zip(respostas).mapNotNull { (t, p) -> p?.let { t to it } }.toMap()
        return montarEvolucao(operacoes, precos, if (indice == null) null else respostas.last(), datasEntre(inicio, hoje))
    }

    /** Da carteira toda ou, com [ticker], de um ativo só. */
    fun ganhos(ticker: String?): RespostaGanhos {
        val codigo = ticker?.let(::cadastrado)
        val operacoes = operacoesDe(codigo)
        val tickers = operacoes.map { it.ticker }.distinct().sorted()
        val desligados = carteira.desligados()
        val precos = tickers.zip(indices.pontos(tickers.map(indices::semAjuste))).mapNotNull { (t, p) -> p?.let { t to it.dados } }.toMap()
        return RespostaGanhos(montarGanhos(operacoes, proventos.listar(codigo).filter { codigo != null || it.ticker !in desligados }, precos, hoje), tickers - precos.keys)
    }

    /** Só ativos cadastrados: o código vai para o endereço da fonte e não pode ser qualquer texto. */
    fun precos(ticker: String, periodo: Periodo?): PrecosDoAtivo? {
        val codigo = cadastrado(ticker)
        val (precos, ajustados) = indices.pontos(listOf(indices.semAjuste(codigo), indices.doAtivo(codigo))).map { it?.dados ?: return null }
        val desde = periodo?.let { hoje.minusMonths(it.meses) } ?: operacoesDe(codigo).firstOrNull()?.data ?: hoje.minusMonths(12)
        val datas = datasEntre(maxOf(desde, precos.first().data), hoje)
        val ultimoAno = precos.filter { it.data > hoje.minusMonths(12) }.ifEmpty { precos.takeLast(1) }.map { it.nivel }
        return PrecosDoAtivo(datas, datas.map { precos.nivelEm(it)!! }, ultimoAno.max(), ultimoAno.min(), rendimentoPorMes(ajustados, hoje))
    }

    /** A página de um ativo mostra os números dele mesmo desligado. */
    private fun operacoesDe(codigo: String?) = if (codigo == null) carteira.operacoes() else carteira.operacoes(comDesligados = true).filter { it.ticker == codigo }

    private fun cadastrado(ticker: String) = ticker.trim().uppercase().also { if (!ativos.existe(it)) throw ErroDePedido("$it não está no painel.") }
}
