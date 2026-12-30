package painel.features.seed.repository

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Repository
import painel.infrastructure.existe

@Repository
class SeedRepository(private val db: JdbcClient) {
    fun jaAplicada(arquivo: String) = db.sql("SELECT 1 FROM seeds_aplicadas WHERE arquivo = ?").param(arquivo).existe()

    fun marcarAplicada(arquivo: String) { db.sql("INSERT INTO seeds_aplicadas (arquivo) VALUES (?)").param(arquivo).update() }
}
