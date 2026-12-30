package painel.features.meudia.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController
import painel.features.meudia.service.MeuDiaService

@RestController
class MeuDiaController(private val meuDia: MeuDiaService) {
    @GetMapping("/meu-dia")
    fun ver() = meuDia.ver()
}
