package painel.features.noticias.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController
import painel.features.noticias.service.NoticiasService

@RestController
class NoticiasController(private val noticias: NoticiasService) {
    @GetMapping("/noticias")
    fun listar() = noticias.listar()
}
