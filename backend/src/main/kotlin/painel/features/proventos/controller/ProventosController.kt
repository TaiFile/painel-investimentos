package painel.features.proventos.controller

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import painel.common.Criado
import painel.features.proventos.dto.NovoProvento
import painel.features.proventos.service.ProventosService

@RestController
@RequestMapping("/proventos")
class ProventosController(private val proventos: ProventosService) {
    @GetMapping
    fun listar() = proventos.listar()

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun registrar(@Valid @RequestBody p: NovoProvento) = Criado(proventos.registrar(p))

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun excluir(@PathVariable id: Int) = proventos.excluir(id)
}
