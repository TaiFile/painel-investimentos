package painel.features.focus.service

import org.slf4j.LoggerFactory
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.boot.context.event.ApplicationReadyEvent
import org.springframework.context.event.EventListener
import org.springframework.stereotype.Component
import painel.features.focus.dto.Focus
import painel.features.indices.service.IndicesService

/** Busca o Focus e as taxas toda vez que liga, sem atrasar a abertura. Se falhar, vale o último guardado. */
@Component
@ConditionalOnProperty("painel.atualizar-ao-ligar")
class AtualizarAoLigar(private val focus: FocusService, private val indices: IndicesService) {
    private val log = LoggerFactory.getLogger(javaClass)

    @EventListener(ApplicationReadyEvent::class)
    fun atualizar() {
        Thread.startVirtualThread {
            indices.taxas(agora = true)
            focus.ler(agora = true)?.takeUnless { it.antigo }?.let { log.info("Focus atualizado: projeções até {}.", it.data) }
        }
    }
}
