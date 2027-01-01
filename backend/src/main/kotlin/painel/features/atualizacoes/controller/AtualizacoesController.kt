package painel.features.atualizacoes.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController
import painel.features.atualizacoes.dto.Atualizacoes
import painel.features.atualizacoes.dto.Tarefa
import painel.features.atualizacoes.repository.AtualizacoesRepository
import painel.infrastructure.Banco

@RestController
class AtualizacoesController(private val anotacoes: AtualizacoesRepository, private val banco: Banco) {
    /** Quando os preços, os rendimentos e o Claude atualizaram o painel pela última vez. */
    @GetMapping("/atualizacoes")
    fun ver() = Atualizacoes(anotacoes.ver(Tarefa.PRECOS), anotacoes.ver(Tarefa.RENDIMENTOS), anotacoes.ver(Tarefa.TESOURO), banco.ligado, anotacoes.ultima())
}
