package painel.features.rendafixa.controller

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import painel.features.rendafixa.dto.CorrecaoDoCofrinho
import painel.features.rendafixa.service.RendaFixaService

@RestController
@RequestMapping("/renda-fixa")
class RendaFixaController(private val rendaFixa: RendaFixaService) {
    @GetMapping
    fun ver() = rendaFixa.ver()

    /** O valor e a taxa de um cofrinho, vistos no app do banco. */
    @PostMapping("/conferidos")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun corrigir(@Valid @RequestBody c: CorrecaoDoCofrinho) { rendaFixa.corrigir(c) }
}
