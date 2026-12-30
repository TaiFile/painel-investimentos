package painel.features.noticias.service

import org.springframework.stereotype.Service
import painel.common.emParalelo
import painel.features.ativos.service.AtivosService
import painel.features.noticias.dto.Noticia
import painel.features.noticias.dto.Noticias
import painel.features.noticias.dto.Tema
import painel.infrastructure.Fontes
import java.time.Duration
import java.time.Instant

private class Feed(val id: String, val fonte: String, val site: String, val url: String, val soCripto: Boolean)
private val FEEDS = listOf(
    Feed("infomoney", "InfoMoney", "infomoney.com.br", "https://www.infomoney.com.br/feed/", soCripto = false),
    Feed("infomoney-bitcoin", "InfoMoney", "infomoney.com.br", "https://www.infomoney.com.br/tudo-sobre/bitcoin/feed/", soCripto = true),
    Feed("investnews", "InvestNews", "investnews.com.br", "https://investnews.com.br/feed/", soCripto = false),
    Feed("livecoins", "Livecoins", "livecoins.com.br", "https://livecoins.com.br/feed/", soCripto = true),
)
private val VALE_POR = Duration.ofDays(15)
private const val POR_TEMA = 40

/** Uma por endereço, da mais nova para a mais antiga. */
private fun organizar(noticias: List<Noticia>) =
    noticias.associateBy { it.url }.values.filter { it.publicadaEm > Instant.now() - VALE_POR }.sortedByDescending { it.publicadaEm }

@Service
class NoticiasService(private val fontes: Fontes, private val ativos: AtivosService) {
    fun listar(): Noticias {
        val respostas = FEEDS.emParalelo { it to buscar(it) }
        val termos = ativos.emCarteira().associate { it.ticker to termosDoAtivo(it) }
        val todas = organizar(respostas.flatMap { it.second?.dados.orEmpty() })
            .map { n -> n.copy(ativos = termos.filterValues { it.citadoEm(n.titulo) }.keys.toList()) }
        return Noticias(
            noticias = Tema.entries.flatMap { t -> todas.filter { it.tema == t }.take(POR_TEMA) },
            falhas = respostas.filter { (_, g) -> g == null || g.antigo }.map { it.first.fonte }.distinct(),
        )
    }

    private fun buscar(f: Feed) = fontes.comCache<List<Noticia>>("noticias:${f.id}", Duration.ofMinutes(20)) { anteriores ->
        val novas = lerRss(fontes.baixar(f.url), f.site).mapNotNull { i ->
            classificar(i, f.soCripto)?.let { Noticia(i.titulo, i.url, i.publicadaEm, f.fonte, it) }
        }
        // O feed só traz as 10 últimas; as que já saíram dele continuam aqui por alguns dias.
        organizar(anteriores.orEmpty() + novas).take(2 * POR_TEMA)
    }
}
