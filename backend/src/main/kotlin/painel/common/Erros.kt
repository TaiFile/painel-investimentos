package painel.common

/** Erro causado pelo pedido (vira HTTP 400), com texto que o usuário pode ler. */
class ErroDePedido(mensagem: String) : RuntimeException(mensagem)
