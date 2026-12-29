package painel.infrastructure

import org.springframework.boot.flyway.autoconfigure.FlywayConfigurationCustomizer
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Component
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.support.TransactionTemplate
import java.sql.ResultSet
import java.time.LocalDate
import javax.sql.DataSource

/** Escritas passam uma por vez, para duas vendas simultâneas não furarem o saldo. Entra tudo ou nada. */
@Component
class Escrita(gerenciador: PlatformTransactionManager, private val db: JdbcClient) {
    private val transacao = TransactionTemplate(gerenciador)

    /** Pode ser chamada dentro de outra: as duas viram uma transação só. */
    fun <T : Any> umaPorVez(fn: () -> T): T = transacao.execute {
        db.sql("SELECT pg_advisory_xact_lock(hashtext('painel:escrita'))").query { _, _ -> }.list()
        fn()
    }
}

fun ResultSet.dia(coluna: String): LocalDate = getObject(coluna, LocalDate::class.java)
fun JdbcClient.StatementSpec.existe(): Boolean = query { _, _ -> true }.list().isNotEmpty()

@Configuration
class Migracoes {
    /**
     * Bancos criados pela versão antiga do backend, em TypeScript, já têm as tabelas da V1.
     * O Flyway passa a cuidar deles a partir dali, sem recriar nada.
     */
    @Bean
    fun adotarBancoAntigo() = FlywayConfigurationCustomizer { flyway ->
        if (completoNaVersaoAntiga(flyway.dataSource)) flyway.baselineOnMigrate(true).baselineVersion("1")
    }

    private fun completoNaVersaoAntiga(fonte: DataSource): Boolean {
        val db = JdbcClient.create(fonte)
        return db.sql("SELECT 1 WHERE to_regclass('migracoes') IS NOT NULL").existe() &&
            db.sql("SELECT 1 FROM migracoes WHERE arquivo = '004_cache_externo.sql'").existe()
    }
}
