package painel.integracao

import org.flywaydb.core.Flyway
import org.flywaydb.core.api.FlywayException
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.jdbc.datasource.DriverManagerDataSource
import painel.apoio.Integracao
import painel.infrastructure.Migracoes
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith

/** Quem já usava o painel não pode perder nada ao trocar o backend. */
class BancoAntigoTest : Integracao() {
    @Autowired lateinit var env: org.springframework.core.env.Environment
    private val antigo by lazy {
        DriverManagerDataSource("${env.getProperty("spring.datasource.url")}?currentSchema=antigo",
            env.getProperty("spring.datasource.username")!!, env.getProperty("spring.datasource.password")!!)
    }
    private val dbAntigo by lazy { JdbcClient.create(antigo) }

    private fun criar(ultimaMigracao: String) {
        db.sql("CREATE SCHEMA antigo").update()
        for (comando in listOf("CREATE TABLE migracoes (arquivo TEXT PRIMARY KEY)", "CREATE TABLE operacoes (id INTEGER)", "CREATE TABLE proventos (id INTEGER PRIMARY KEY)",
            "INSERT INTO operacoes VALUES (7)", "INSERT INTO migracoes VALUES ('$ultimaMigracao')")) dbAntigo.sql(comando).update()
    }
    private fun migrar() = Flyway.configure().dataSource(antigo).defaultSchema("antigo").also(Migracoes().adotarBancoAntigo()::customize).load().migrate()

    @AfterEach fun apagar() { db.sql("DROP SCHEMA IF EXISTS antigo CASCADE").update() }

    @Test
    fun `adota o banco da versão anterior sem mexer nos dados`() {
        criar("004_cache_externo.sql")
        // Pula a V1, que ele já tem, e recebe só as seguintes.
        assertEquals(listOf("2", "3", "4", "5", "6", "7", "8", "9"), migrar().migrations.map { it.version })
        assertEquals(7, dbAntigo.sql("SELECT id FROM operacoes").query(Int::class.java).single())
    }

    @Test
    fun `não toca em um banco que não conhece`() {
        criar("001_inicial.sql")
        assertFailsWith<FlywayException> { migrar() }
    }
}
