package painel

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController
import painel.infrastructure.existe

@RestController
class SaudeController(private val db: JdbcClient) {
    /** Usado pelo Docker para saber se o backend e o banco estão de pé. */
    @GetMapping("/saude")
    fun saude() = mapOf("ok" to db.sql("SELECT 1").existe())
}
