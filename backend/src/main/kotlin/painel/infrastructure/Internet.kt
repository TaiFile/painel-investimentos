package painel.infrastructure

import org.springframework.stereotype.Component
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Duration

fun interface Internet { fun baixar(url: String): String }

/** Os endereços são fixos no código. Nada que a pessoa digita vira endereço. */
@Component
class InternetReal : Internet {
    private val cliente = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(10)).followRedirects(HttpClient.Redirect.NORMAL).build()

    override fun baixar(url: String): String {
        val pedido = HttpRequest.newBuilder(URI(url)).timeout(Duration.ofSeconds(10))
            .header("User-Agent", "Mozilla/5.0 (compatible; painel-investimentos)").header("Accept", "*/*").build()
        val r = cliente.send(pedido, HttpResponse.BodyHandlers.ofString())
        check(r.statusCode() in 200..299) { "HTTP ${r.statusCode()}" }
        return r.body()
    }
}
