package painel.features.seed.service

import org.slf4j.LoggerFactory
import org.springframework.beans.factory.SmartInitializingSingleton
import org.springframework.beans.factory.annotation.Value
import org.springframework.context.annotation.Profile
import org.springframework.stereotype.Component
import java.nio.file.Path

/** Roda depois das migrações e antes de a API abrir a porta. */
@Component
@Profile("!mcp")
class SeedAoLigar(
    private val seed: SeedService,
    @param:Value("\${painel.seed}") private val arquivo: String,
    @param:Value("\${painel.pasta-seeds}") private val pasta: String,
) : SmartInitializingSingleton {
    override fun afterSingletonsInstantiated() = LoggerFactory.getLogger(javaClass).info(seed.aplicar(arquivo, Path.of(pasta)))
}
