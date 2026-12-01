---
name: rataria-pessoas
description: "Use when the user asks for the public presence or social media profiles of a specific person (\"redes sociais de\", \"perfis de\", \"Instagram/Facebook de\", \"quem é\", \"visão geral sobre a pessoa\") from a name, e-mail, phone, username or other clues, and wants a source-grounded overview in the style of the Google AI Overview. Companion of RatarIA for people; not for products, companies or markets."
---

# RatarIA Pessoas

Montar a visão geral pública de uma pessoa no formato da Visão geral criada por IA do Google:
um resumo, os perfis com a grafia exata, os nomes semelhantes e as fontes. Cada perfil traz link,
nome exibido, como foi achado e o quanto se liga à pessoa.

## Limites

- Só o que está publicado. Nada de dado vazado, base de vazamento ou painel de consulta ilegal.
- Sem burlar proteção: não resolver CAPTCHA nem desafio anti-robô, não trocar de IP para fugir
  de bloqueio, não usar conta falsa nem disfarçar a automação. Bloqueio vira pendência.
- Sem dado sensível da pessoa (saúde, religião, política, origem, vida sexual, biometria) e sem
  perfil de menor de idade.
- O nome sozinho nunca prova que um perfil é da pessoa. Registre a finalidade informada no pedido.

## Entrada

Nome completo. Opcionais: e-mail, telefone, usuário conhecido, cidade, profissão, empresa, escola.
Pista vinda de pesquisa anterior é hipótese a conferir, não fato.

## Canais, nesta ordem

1. **Script** (`scripts/pessoas.mjs perfis`), quando houver terminal com Node.js 18.3+ e rede.
   Consulta o diretório público do Facebook, confere a URL pública de candidatos de usuário
   (Instagram, Facebook, Threads, YouTube e GitHub), repete o usuário achado nas outras redes,
   busca por API quando há chave (`SERPER_API_KEY`, `TAVILY_API_KEY` ou `BRAVE_API_KEY`), lê o
   Gravatar do e-mail e a região do DDD. Para não deixar dado pessoal na linha de comando, use
   `--entrada pedido.json`.
2. **Navegador do operador**, quando o agente controla o navegador de quem pediu (Claude in Chrome,
   navegador do Codex ou do Antigravity). Busca do Google com a correção desligada (`&nfpr=1`) e uma
   consulta por rede; a busca interna da rede também vale com a sessão do próprio operador. A
   Visão geral do Google, quando aparece, é pista: cite a fonte primária que ela aponta e só cite
   a própria Visão geral quando não achar outra.
3. **Busca web do agente**: a grafia mais comum do nome (sem a letra trocada, com acento) e os
   homônimos conhecidos dela (artistas, políticos, atletas, pesquisadores), mesmo sem ligação com
   o caso, como a Visão geral do Google faz; depois notoriedade, imprensa e menções públicas.
4. **Conferir cada perfil achado**: rode `conferir --rede <rede> --usuario <u>` para os usuários
   que o navegador ou a busca trouxeram e leia o nome exibido. O que não abre sem login fica
   "não verificado".

Sem script nem navegador, Instagram, LinkedIn, TikTok e X raramente aparecem: a busca embutida dos
agentes quase nunca devolve página de perfil. Diga isso na entrega em vez de concluir que não existe.
Detalhes, consultas e riscos de cada canal: [canais](references/canais.md).

## Ligação e nível

| Nível | Quando |
| --- | --- |
| Muito provável | Âncora forte e mais uma pista de outro tipo |
| Provável | Âncora forte, ou duas pistas de tipos diferentes |
| Possível | Nome e uma pista (cidade, profissão, escola, empresa) |
| Mesmo nome | Só o nome bate |

Âncora forte: o e-mail ou o telefone da pessoa aparece na página do perfil; o Gravatar do e-mail
aponta o perfil; o usuário do perfil é o usuário distintivo do e-mail (`ana.lima82`, não
`ana.lima`). A grafia do script (`exata`, `contem`, `variante`, `outra`) separa a grafia exata
dos nomes semelhantes; nível e grafia são coisas diferentes.

## Entrega

Escreva `visao-geral.json` no formato de [visão geral](assets/visao-geral.md) e gere a página:

```sh
node <skill>/scripts/pessoas.mjs visao-geral --entrada visao-geral.json --html visao-geral.html --md visao-geral.md
```

Responda com o Markdown gerado e os links de cada perfil. Diga quais canais foram usados, o que
ficou bloqueado e o que muda com uma pista a mais (cidade, empresa, e-mail).

## Recursos

| Momento | Ler |
| --- | --- |
| Antes de pesquisar | [Canais e consultas](references/canais.md) |
| Montar a entrega | [Visão geral](assets/visao-geral.md) |
| Conferir um registro preenchido | [Exemplo fictício](assets/exemplo-visao-geral.json) |
| Ajuda do script | `node <skill>/scripts/pessoas.mjs --help` |

Para inventário mais amplo (empresa, produto, fontes longas), use a skill RatarIA.
