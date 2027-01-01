package painel.features.rentabilidade.service

import org.springframework.stereotype.Service
import painel.common.ErroDePedido
import painel.common.paraReais
import painel.features.carteira.repository.CarteiraRepository
import painel.features.indices.dto.Ponto
import painel.features.indices.service.IndicesService
import painel.features.proventos.repository.ProventosRepository
import painel.features.rendafixa.dto.TipoAplicacao
import painel.features.rendafixa.repository.LinhaAplicacao
import painel.features.rendafixa.service.HistoricoRendaFixa
import painel.features.rendafixa.service.RendaFixaService
import painel.features.rendafixa.service.cofrinho
import painel.features.rendafixa.service.noTesouro
import painel.features.rentabilidade.dto.RespostaRentabilidade
import java.time.Clock
import java.time.LocalDate

@Service
class RentabilidadeService(
    private val carteira: CarteiraRepository, private val proventos: ProventosRepository, private val rendaFixa: RendaFixaService,
    private val indices: IndicesService, private val relogio: Clock,
) {
    private val hoje get() = LocalDate.now(relogio)

    /** Bolsa, títulos e cofrinhos ligados. O saldo parado em conta fica de fora. */
    fun ver(): RespostaRentabilidade {
        val historico = rendaFixa.historico()
        val aplicacoes = historico.aplicacoes.filter { it.tipo != TipoAplicacao.CONTA }
        val operacoes = carteira.operacoes()
        if (aplicacoes.isEmpty() && operacoes.isEmpty()) return RespostaRentabilidade(null, emptyList())

        val cdi = indices.pontos(indices.cdi)?.dados ?: throw ErroDePedido("Não consegui buscar o CDI agora. Tente de novo em alguns minutos.")
        val tickers = operacoes.map { it.ticker }.distinct()
        val precos = tickers.zip(indices.pontos(tickers.map(indices::semAjuste))).mapNotNull { (t, p) -> p?.let { t to it.dados } }.toMap()
        val bolsa = operacoes.filter { it.ticker in precos }.takeIf { it.isNotEmpty() }?.let { ops -> ParteBolsa(ops, proventos.listar(null).filter { it.ticker in precos }, precos, hoje) }
        val doTesouro = rendaFixa.precosDoTesouro()
        val semPreco = mutableListOf<String>()
        val partes = aplicacoes.mapNotNull { a ->
            if (a.tipo == TipoAplicacao.COFRINHO) return@mapNotNull parteCofrinho(a, historico, cdi)
            val publicado = doTesouro?.de(a)
            if (noTesouro(a) != null && publicado == null) { semPreco += a.nome; return@mapNotNull null }
            parteTitulo(a, historico, publicado)
        }
        return RespostaRentabilidade(montarRentabilidade(listOfNotNull(bolsa) + partes, cdi, hoje), tickers.filter { it !in precos }.sorted() + semPreco)
    }

    private fun parteCofrinho(a: LinhaAplicacao, h: HistoricoRendaFixa, cdi: List<Ponto>) =
        cofrinho(h.lancamentos.filter { it.aplicacao == a.id }, h.conferidos.find { it.aplicacao == a.id }, cdi, a.percentualCdi, hoje)?.let(::ParteCofrinho)

    /** Sem preço publicado, como em um CDB, vale o que o banco informou em cada leitura. */
    private fun parteTitulo(a: LinhaAplicacao, h: HistoricoRendaFixa, publicado: List<Ponto>?): Parte? {
        val valores = h.valores.filter { it.aplicacao == a.id && it.quantidade != null }
        val ultimo = valores.lastOrNull() ?: return null
        val lidos = valores.map { Ponto(it.data, paraReais(it.centavos) / it.quantidade!!) }
        val desde = a.historicoDesde?.takeIf { publicado != null } ?: valores.first().data
        return ParteTitulo(ultimo.quantidade!!, paraReais(ultimo.centavos), h.lancamentos.filter { it.aplicacao == a.id }, publicado ?: lidos, desde)
    }
}
