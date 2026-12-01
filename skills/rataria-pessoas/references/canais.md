# Canais e consultas

Cada canal acha uma parte. Use todos os disponíveis e registre o que cada um devolveu,
inclusive bloqueio e ausência de resultado.

## 1. Script `pessoas.mjs`

| Comando | O que faz |
| --- | --- |
| `perfis --nome "Nome"` | Todos os passos abaixo, numa saída JSON |
| `diretorio --nome "Nome"` | Perfis do diretório público do Facebook (`facebook.com/public/Nome-Sobrenome`) |
| `conferir --rede instagram --usuario u` | Abre a URL pública e devolve `existe`, `nao_existe` ou `nao_verificavel` com o nome exibido |
| `buscar --consulta '"Nome"' --site instagram.com` | Busca por API, com chave no ambiente |
| `gravatar --email e` | Nome, local, empresa e contas que o titular verificou no Gravatar |
| `variantes --nome "Nome"` | Grafias, candidatos de usuário, usuário do e-mail e região do DDD |
| `visao-geral --entrada v.json --html v.html` | Página no formato da Visão geral |

- **Diretório do Facebook:** página pública feita para achar pessoas sem login. Traz nome e link de
  cada perfil com aquele nome, inclusive grafias próximas.
- **Conferência de URL:** Instagram, Facebook e Threads confirmam que um perfil existe, nunca que não
  existe; GitHub e YouTube respondem 404. TikTok, LinkedIn e X pedem login ou desafio anti-robô e
  ficam de fora da conferência.
- **Mesmo usuário em outra rede:** quem usa `fulano.silva` numa rede costuma repeti-lo. O script
  confere, nas outras redes, o usuário de cada perfil achado com o nome pedido.
- **Busca por API:** `SERPER_API_KEY` (resultados do Google), `TAVILY_API_KEY` ou `BRAVE_API_KEY`;
  `RATARIA_BUSCA` escolhe quando há mais de uma. É o canal automático que acha Instagram, LinkedIn,
  TikTok e X. A chave fica no ambiente, nunca no chat nem no acervo.
- **Gravatar:** pelo hash SHA-256 do e-mail. `GRAVATAR_API_KEY` é opcional.
- Uma requisição por vez em cada site, com 2,5 s de intervalo e User-Agent que identifica a
  RatarIA. Nada de navegador furtivo, proxy ou rotação de IP.

## 2. Navegador do operador

Use a busca do Google pela URL, com a correção automática desligada:

```text
https://www.google.com/search?q=<consulta>&hl=pt-BR&nfpr=1
```

Consultas, nesta ordem (nome entre aspas):

| Consulta | Para quê |
| --- | --- |
| `informações sobre a pessoa "Nome"` | Ler a Visão geral do Google, quando aparece, e as fontes que ela cita |
| `site:instagram.com "Nome"` | Perfis do Instagram (título `Nome (@usuario) • Instagram photos and videos`) |
| `site:facebook.com "Nome"` | Perfis e páginas do Facebook |
| `site:linkedin.com/in "Nome"` | Perfis profissionais |
| `site:tiktok.com "Nome"`, `site:x.com "Nome"`, `site:youtube.com "Nome"` | Demais redes |
| `"Nome" cidade`, `"Nome" profissão` | Ligar um perfil à pessoa |

Leia os títulos dos resultados e abra cada perfil. Se o Google mostrar desafio (`/sorry`, CAPTCHA),
pare e registre. Com a sessão do próprio operador, a busca interna da rede também vale:
`facebook.com/search/people/?q=Nome`, a busca do Instagram, `tiktok.com/search/user?q=Nome`. No
LinkedIn logado, abrir um perfil avisa a pessoa: prefira o título do índice.

As buscas ficam no histórico da conta Google e das redes usadas no navegador.

## 3. Busca web do agente

Use para o que não é perfil: homônimos conhecidos (um cantor, um político ou um atleta com nome
parecido), grafia mais comum do nome, notoriedade, imprensa, publicações e documentos públicos.
Varie grafias com e sem acento e com letras trocadas.

## 4. E-mail e telefone

- O começo do e-mail entra primeiro na lista de candidatos de usuário. Só é âncora forte quando é
  distintivo e não é caixa de setor (`contato`, `vendas`, `reservas`).
- O e-mail exato entre aspas na busca por API acha páginas que o publicam.
- Do telefone sai a região do DDD (tabela da Anatel) e o número em dois formatos para a busca exata.
  A região confere com a cidade de um perfil; o número numa página pública é âncora forte.
- A visão geral não repete o e-mail nem o telefone da entrada.

## Riscos e responsabilidade

- O `robots.txt` do Facebook barra robôs genéricos em todo o site. O diretório é uma consulta por
  pessoa, feita a pedido do operador, sem rastreamento; quem decide usá-lo é o operador.
- Os termos das redes proíbem coleta automatizada. Use em volume de pesquisa pontual.
- Serviços que devolvem resultados do Google por API (como o Serper) carregam o risco jurídico da
  raspagem que fazem; a decisão de contratar é do operador.
- LGPD: registre a finalidade e a base legal (dado tornado público pelo titular, art. 7º, §4º, ou
  legítimo interesse, arts. 7º, IX, e 10), avise a pessoa quando a finalidade pedir e não guarde
  mais do que o necessário.
