package painel.features.operacoes.controller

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
import painel.features.operacoes.dto.NovaOperacao
import painel.features.operacoes.service.OperacoesService

@RestController
@RequestMapping("/operacoes")
class OperacoesController(private val operacoes: OperacoesService) {
    @GetMapping
    fun listar() = operacoes.listar()

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun registrar(@Valid @RequestBody op: NovaOperacao) = Criado(operacoes.registrar(op))

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun excluir(@PathVariable id: Int) = operacoes.excluir(id)
}
