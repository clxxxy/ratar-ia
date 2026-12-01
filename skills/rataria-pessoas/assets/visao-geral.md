# Visão geral

A entrega imita a Visão geral criada por IA do Google: um parágrafo que responde, seções curtas
numeradas, cada item com a fonte ao lado, e uma pergunta final que diz que pista ajudaria.

## Como escrever

1. **Resumo**, 1 a 2 frases. Diga se há figura pública com a grafia exata, se há perfis pessoais
   com esse nome e se o nome parece variante de outro mais comum. Exemplo: "Não há figuras públicas
   relevantes com o nome exato X, mas há perfis pessoais com esse nome e homônimos conhecidos
   chamados Y."
2. **Perfis com a grafia exata ("Nome")**: as redes onde o nome aparece igual, com link para cada
   perfil. Não descreva a vida da pessoa além do que o perfil público mostra.
3. **Possíveis nomes semelhantes ("Variante")**: a grafia mais comum e os homônimos conhecidos
   dela (quem é, onde atua, uma linha cada, com fonte), mesmo sem ligação com o caso. Eles explicam
   boa parte dos resultados de busca e evitam confundir a pessoa com alguém famoso.
4. **Outras menções públicas**, quando houver: documentos, imprensa, listas, cada uma com fonte.
5. **Pergunta final**: que dado separaria a pessoa dos homônimos (cidade, área, empresa).

Regras: só o que foi encontrado, com fonte primária; sem e-mail ou telefone da entrada; nível de
cada perfil pela tabela da skill; "Mesmo nome" quando só o nome bate; `gerado_em` é o horário real
da pesquisa (o campo `gerado_em` da saída de `perfis`). Escreva em português, frases curtas.

## Formato do `visao-geral.json`

```json
{
  "schema_version": 1,
  "consulta": "Nome pesquisado",
  "gerado_em": "2026-12-01T10:00:00-03:00",
  "sugestao": "Grafia mais comum (opcional)",
  "resumo": "Texto do primeiro parágrafo. Aceita [rótulo](https://...) e **negrito**.",
  "secoes": [
    {
      "titulo": "Perfis com a grafia exata (\"Nome pesquisado\")",
      "itens": [
        { "rotulo": "Redes sociais", "texto": "Contas pessoais no [Instagram](https://...) e no [Facebook](https://...).", "fontes": ["f1", "f2"] }
      ]
    }
  ],
  "perfis": [
    { "rede": "Instagram", "nome": "Nome exibido", "usuario": "usuario", "url": "https://...", "grafia": "exata", "nivel": "Mesmo nome", "achado_por": "busca site:instagram.com" }
  ],
  "pergunta_final": "Para localizar a pessoa exata, informe a cidade ou a área de atuação.",
  "fontes": [
    { "id": "f1", "titulo": "Título da página", "url": "https://...", "trecho": "Trecho curto (opcional)" }
  ]
}
```

`fontes` de cada item precisa existir em `fontes`. Links aceitos só com `http` ou `https`. O script
`visao-geral` valida, escapa o texto e gera HTML e Markdown.
