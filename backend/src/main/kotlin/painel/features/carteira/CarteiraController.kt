package painel.features.carteira

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import painel.infrastructure.existe
import java.time.LocalDate

@RestController
class CarteiraController(private val carteira: CarteiraService, private val db: JdbcClient) {
    @GetMapping("/painel")
    fun ver(@RequestParam data: LocalDate?) = carteira.ver(data)

    /** Usado pelo Docker para saber se o backend e o banco estão de pé. */
    @GetMapping("/saude")
    fun saude() = mapOf("ok" to db.sql("SELECT 1").existe())
}
