package painel.features.focus.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController
import painel.features.focus.service.FocusService
import tools.jackson.databind.node.NullNode

@RestController
class FocusController(private val focus: FocusService) {
    /** O JSON é null quando o Banco Central não respondeu e nunca respondeu antes. */
    @GetMapping("/focus")
    fun ler(): Any = focus.ler() ?: NullNode.instance
}
