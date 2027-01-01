package painel.features.corretora.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController
import painel.features.corretora.service.CorretoraService

@RestController
class CorretoraController(private val corretora: CorretoraService) {
    /** Os ativos em que o painel e a corretora têm quantidades diferentes. */
    @GetMapping("/corretora/diferencas")
    fun diferencas() = corretora.diferencas()
}
