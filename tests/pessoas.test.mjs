import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  analisarTelefone, buscarWeb, candidatosDeUsuario, classificarPerfil, compararGrafia, consultasDeBusca, escolherFonte,
  lerDiretorioFacebook, levantarPerfis, nomeDoTitulo, perfilDeUrl, renderizarHtml, renderizarMarkdown, urlDoDiretorioFacebook,
  usuarioDistintivo, usuarioDoEmail, validarVisaoGeral, variantesDoNome,
} from '../skills/rataria-pessoas/scripts/pessoas.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const script = path.join(root, 'skills', 'rataria-pessoas', 'scripts', 'pessoas.mjs');
const exemplo = path.join(root, 'skills', 'rataria-pessoas', 'assets', 'exemplo-visao-geral.json');

// Dados fictícios: nomes inventados, nenhuma página real.
const resposta = (status, texto, url = '') => ({
  status, ok: status >= 200 && status < 300, url,
  text: async () => texto,
  json: async () => JSON.parse(texto),
});
const paginaDePerfil = titulo => `<html><head><meta property="og:title" content="${titulo}"><title>${titulo}</title></head><body></body></html>`;

test('variantes, candidatos, usuario do e-mail e telefone', () => {
  assert.deepEqual(variantesDoNome('  Ana   de Souza Lima '), ['Ana de Souza Lima', 'Ana Souza Lima', 'Ana Lima', 'Ana Souza']);
  assert.deepEqual(variantesDoNome('João Ávila'), ['João Ávila', 'Joao Avila']);
  assert.throws(() => variantesDoNome('   '), /nome/i);
  assert.throws(() => variantesDoNome('a'.repeat(121)), /120/);
  const candidatos = candidatosDeUsuario('Ana de Souza Lima', { usuarioEmail: 'ana.lima82' });
  assert.equal(candidatos[0], 'ana.lima82');
  for (const esperado of ['analima', 'ana.lima', 'ana_lima', 'anasouzalima', 'anasouza']) assert.ok(candidatos.includes(esperado), esperado);
  assert.ok(candidatos.length <= 12);
  assert.equal(usuarioDoEmail('Ana.Lima82+promo@Example.test'), 'ana.lima82');
  assert.equal(usuarioDoEmail('sem-arroba'), '');
  assert.equal(usuarioDistintivo('ana.lima82', 'Ana de Souza Lima'), true);
  assert.equal(usuarioDistintivo('ana.lima', 'Ana de Souza Lima'), false);
  assert.equal(usuarioDistintivo('reservas.sp', 'Ana Lima'), false);
  assert.equal(usuarioDistintivo('ana123456', 'Ana Lima'), false);
  const telefone = analisarTelefone('+55 (19) 98765-4321');
  assert.equal(telefone.regiao, 'DDD 19, Campinas e região (SP)');
  assert.deepEqual(telefone.formatos, ['+55 19 98765-4321', '(19) 98765-4321']);
  assert.equal(analisarTelefone('(11) 3333-4444').formatos[1], '(11) 3333-4444');
  assert.equal(analisarTelefone('+351 912 345 678').pais, 'exterior');
  assert.equal(analisarTelefone('123').pais, 'desconhecido');
  assert.equal(urlDoDiretorioFacebook('Ana Ávila'), 'https://www.facebook.com/public/Ana-%C3%81vila');
});

test('grafia separa nome exato, nome contido, variante e outro nome', () => {
  assert.equal(compararGrafia('Marina Exemplo', 'marina EXEMPLO'), 'exata');
  assert.equal(compararGrafia('Marina de Exemplo', 'Marina Exemplo'), 'exata');
  assert.equal(compararGrafia('Marina Exemplo', 'Marina Costa Exemplo'), 'contem');
  assert.equal(compararGrafia('Marnia Exemplo', 'Marina Exemplo'), 'variante');
  assert.equal(compararGrafia('Luis Exemplo', 'Luiz Exemplo'), 'variante');
  assert.equal(compararGrafia('Marina Exemplo', 'Paulo Teste'), 'outra');
  assert.equal(compararGrafia('Marina Exemplo', ''), 'sem_nome');
});

test('diretorio do Facebook devolve perfis com nome, sem links de sistema nem duplicatas', () => {
  const html = `
    <a href="https://www.facebook.com/recover/initiate">Esqueceu a conta?</a>
    <a href="https://www.facebook.com/public/Marina-Exemplo">English (US)</a>
    <a href="https://www.facebook.com/help/123">Ajuda</a>
    <a title="Marina Exemplo" aria-label="Marina Exemplo" href="https://www.facebook.com/marina.exemplo"><img src="x"></a>
    <a href="https://www.facebook.com/marina.exemplo">Marina Exemplo</a>
    <a href="https://www.facebook.com/marina.exemplo/photos">Ver fotos</a>
    <a href="https://www.facebook.com/people/Mariana-Exemplo/pfbid0abc">Mariana &amp; Exemplo</a>
    <a href="https://www.facebook.com/profile.php?id=1234&amp;ref=br">Marina E.</a>
    <a href="https://www.facebook.com/watch/">Vídeo</a>`;
  assert.deepEqual(lerDiretorioFacebook(html), [
    { rede: 'facebook', usuario: 'marina.exemplo', url: 'https://www.facebook.com/marina.exemplo', nome: 'Marina Exemplo' },
    { rede: 'facebook', usuario: '', url: 'https://www.facebook.com/people/Mariana-Exemplo/pfbid0abc', nome: 'Mariana & Exemplo' },
    { rede: 'facebook', usuario: '', url: 'https://www.facebook.com/profile.php?id=1234', nome: 'Marina E.' },
  ]);
});

test('classificacao de perfil distingue existe, nao existe e nao verificavel', () => {
  const instagram = paginaDePerfil('Marina Exemplo (@marinaexemplo) • Instagram photos and videos');
  assert.deepEqual(classificarPerfil('instagram', 'marinaexemplo', { status: 200, url: 'https://www.instagram.com/marinaexemplo/', texto: instagram }), { situacao: 'existe', nome: 'Marina Exemplo' });
  assert.equal(classificarPerfil('instagram', 'x', { status: 200, url: 'https://www.instagram.com/accounts/login/', texto: '' }).situacao, 'nao_verificavel');
  assert.equal(classificarPerfil('instagram', 'x', { status: 200, url: 'https://www.instagram.com/x/', texto: '<html></html>' }).situacao, 'nao_verificavel');
  assert.equal(classificarPerfil('github', 'x', { status: 404, url: 'https://github.com/x', texto: '' }).situacao, 'nao_existe');
  assert.equal(classificarPerfil('facebook', 'marina.exemplo', { status: 200, url: 'https://www.facebook.com/marina.exemplo', texto: paginaDePerfil('Facebook') }).situacao, 'nao_verificavel');
  assert.deepEqual(classificarPerfil('facebook', 'marina.exemplo', { status: 200, url: 'https://www.facebook.com/marina.exemplo', texto: paginaDePerfil('Marina Exemplo') }), { situacao: 'existe', nome: 'Marina Exemplo' });
  assert.equal(classificarPerfil('facebook', 'x', { status: 200, url: 'https://www.facebook.com/x', texto: paginaDePerfil('Esta página não está disponível') }).situacao, 'nao_existe');
  assert.equal(classificarPerfil('youtube', 'canal', { status: 429, url: '', texto: '' }).situacao, 'nao_verificavel');
  assert.equal(classificarPerfil('tiktok', 'marina', { status: 200, url: 'https://www.tiktok.com/@marina', texto: paginaDePerfil('TikTok') }).situacao, 'nao_verificavel');
  const github = '<meta property="og:title" content="mexemplo - Overview"><span class="p-name" itemprop="name">Marina Exemplo</span>';
  assert.deepEqual(classificarPerfil('github', 'mexemplo', { status: 200, url: 'https://github.com/mexemplo', texto: github }), { situacao: 'existe', nome: 'Marina Exemplo' });
});

test('URL de resultado vira perfil so quando aponta para um perfil', () => {
  assert.deepEqual(perfilDeUrl('https://www.instagram.com/marinaexemplo/?hl=pt'), { rede: 'instagram', usuario: 'marinaexemplo', url: 'https://www.instagram.com/marinaexemplo/' });
  assert.equal(perfilDeUrl('https://www.instagram.com/p/C0abc/'), null);
  assert.equal(perfilDeUrl('https://www.facebook.com/marina.exemplo/posts/123').usuario, 'marina.exemplo');
  assert.equal(perfilDeUrl('https://pt-br.facebook.com/marina.exemplo').url, 'https://www.facebook.com/marina.exemplo');
  assert.equal(perfilDeUrl('https://www.facebook.com/groups/123'), null);
  assert.deepEqual(perfilDeUrl('https://br.linkedin.com/in/marina-exemplo-1a2b'), { rede: 'linkedin', usuario: 'marina-exemplo-1a2b', url: 'https://www.linkedin.com/in/marina-exemplo-1a2b' });
  assert.equal(perfilDeUrl('https://x.com/home'), null);
  assert.equal(perfilDeUrl('https://twitter.com/mexemplo').url, 'https://x.com/mexemplo');
  assert.equal(perfilDeUrl('https://www.threads.com/@marinaexemplo').rede, 'threads');
  assert.equal(perfilDeUrl('https://www.youtube.com/@MarinaExemplo').url, 'https://www.youtube.com/@marinaexemplo');
  assert.equal(perfilDeUrl('https://www.tiktok.com/@marina.exemplo/video/1').usuario, 'marina.exemplo');
  assert.equal(perfilDeUrl('https://github.com/mexemplo/repositorio'), null);
  assert.equal(perfilDeUrl('javascript:alert(1)'), null);
  assert.equal(nomeDoTitulo('Marina Exemplo (@marinaexemplo) • Instagram photos and videos'), 'Marina Exemplo');
  assert.equal(nomeDoTitulo('Marina Exemplo - Designer - Empresa | LinkedIn'), 'Marina Exemplo');
  assert.equal(nomeDoTitulo('Marina Exemplo | Facebook'), 'Marina Exemplo');
  assert.equal(nomeDoTitulo('@marinaexemplo • Instagram photos and videos'), '');
});

test('busca por API monta o pedido de cada fonte e le os resultados', async () => {
  const pedidos = [];
  const fetch = async (url, init = {}) => {
    pedidos.push({ url, init });
    if (url.startsWith('https://google.serper.dev')) return resposta(200, JSON.stringify({ organic: [{ title: 'Marina Exemplo (@marinaexemplo) • Instagram', link: 'https://www.instagram.com/marinaexemplo/', snippet: 'perfil' }, { title: 'sem link' }] }));
    if (url.startsWith('https://api.tavily.com')) return resposta(200, JSON.stringify({ results: [{ title: 'Marina Exemplo', url: 'https://www.facebook.com/marina.exemplo', content: 'texto' }] }));
    if (url.startsWith('https://api.search.brave.com')) return resposta(200, JSON.stringify({ web: { results: [{ title: 'Marina', url: 'https://x.com/mexemplo', description: 'desc' }] } }));
    return resposta(500, '');
  };
  const serper = await buscarWeb({ termo: '"Marina Exemplo"', dominio: 'instagram.com' }, { fonte: 'serper', chave: 'chave-serper', fetch });
  assert.deepEqual(serper, [{ titulo: 'Marina Exemplo (@marinaexemplo) • Instagram', url: 'https://www.instagram.com/marinaexemplo/', trecho: 'perfil' }]);
  const corpo = JSON.parse(pedidos[0].init.body);
  assert.equal(corpo.q, 'site:instagram.com "Marina Exemplo"');
  assert.equal(corpo.autocorrect, false);
  assert.equal(pedidos[0].init.headers['X-API-KEY'], 'chave-serper');
  const tavily = await buscarWeb({ termo: '"Marina Exemplo"', dominio: 'linkedin.com/in' }, { fonte: 'tavily', chave: 'chave-tavily', fetch });
  assert.equal(tavily[0].url, 'https://www.facebook.com/marina.exemplo');
  assert.deepEqual(JSON.parse(pedidos[1].init.body).include_domains, ['linkedin.com']);
  assert.equal(pedidos[1].init.headers.Authorization, 'Bearer chave-tavily');
  const brave = await buscarWeb({ termo: '"Marina Exemplo"' }, { fonte: 'brave', chave: 'chave-brave', fetch });
  assert.equal(brave[0].trecho, 'desc');
  const parametros = new URL(pedidos[2].url).searchParams;
  assert.equal(parametros.get('q'), '"Marina Exemplo"');
  assert.equal(parametros.get('spellcheck'), '0');
  assert.equal(pedidos[2].init.headers['X-Subscription-Token'], 'chave-brave');
  await assert.rejects(() => buscarWeb({ termo: 'x' }, { fonte: 'outra', chave: 'k', fetch }), /desconhecida/);
  await assert.rejects(() => buscarWeb({ termo: 'x' }, { fonte: 'serper', chave: 'k', fetch: async () => resposta(401, '') }), /HTTP 401/);
});

test('fonte de busca segue a variavel escolhida e nunca inventa chave', () => {
  assert.equal(escolherFonte({}), null);
  assert.deepEqual(escolherFonte({ TAVILY_API_KEY: 't', SERPER_API_KEY: 's' }), { fonte: 'serper', chave: 's' });
  assert.deepEqual(escolherFonte({ TAVILY_API_KEY: 't', SERPER_API_KEY: 's', RATARIA_BUSCA: 'tavily' }), { fonte: 'tavily', chave: 't' });
  assert.deepEqual(escolherFonte({ BRAVE_SEARCH_API_KEY: 'b' }), { fonte: 'brave', chave: 'b' });
  assert.equal(escolherFonte({ RATARIA_BUSCA: 'brave' }), null);
  assert.throws(() => escolherFonte({ RATARIA_BUSCA: 'google' }), /RATARIA_BUSCA/);
  const consultas = consultasDeBusca('Marina Exemplo', { telefone: analisarTelefone('11987654321'), email: 'marina82@example.test', cidade: 'Campinas' });
  assert.ok(consultas.some(item => item.dominio === 'instagram.com' && item.termo === '"Marina Exemplo"'));
  assert.ok(consultas.some(item => item.termo === '"Marina Exemplo" "Campinas"'));
  assert.ok(consultas.some(item => item.termo === '"(11) 98765-4321"'));
});

function redeFicticia({ comBusca = false } = {}) {
  const chamadas = [];
  const paginas = {
    'https://www.facebook.com/public/Marina-Exemplo': `
      <a title="Marina Exemplo" href="https://www.facebook.com/marina.exemplo">Marina Exemplo</a>
      <a href="https://www.facebook.com/mariana.exemplo.77">Mariana Exemplo</a>`,
    'https://www.facebook.com/marina.exemplo': paginaDePerfil('Marina Exemplo'),
    'https://www.instagram.com/marinaexemplo/': paginaDePerfil('Marina Exemplo (@marinaexemplo) • Instagram photos and videos'),
    'https://www.instagram.com/marina.exemplo/': paginaDePerfil('Marina Exemplo (@marina.exemplo) • Instagram photos and videos'),
    'https://github.com/marinaexemplo': '<meta property="og:title" content="marinaexemplo - Overview"><span itemprop="name">Paulo Outro</span>',
  };
  const fetch = async (url, init = {}) => {
    chamadas.push(url);
    if (url === 'https://google.serper.dev/search') {
      const { q } = JSON.parse(init.body);
      const organic = q.startsWith('site:instagram.com')
        ? [{ title: 'Marina Exemplo (@marinaexemplo) • Instagram photos and videos', link: 'https://www.instagram.com/marinaexemplo/', snippet: 'Campinas' }]
        : [];
      return resposta(200, JSON.stringify({ organic }));
    }
    if (url.startsWith('https://api.gravatar.com/v3/profiles/')) {
      return resposta(200, JSON.stringify({ display_name: 'Marina', verified_accounts: [{ service_label: 'GitHub', url: 'https://github.com/marina-dev' }, { service_label: 'Mau', url: 'javascript:alert(1)' }] }));
    }
    if (url === 'https://github.com/marina-dev') return resposta(200, '<span itemprop="name">Marina Exemplo</span>', url);
    if (Object.hasOwn(paginas, url)) return resposta(200, paginas[url], url);
    if (url.startsWith('https://www.threads.com/')) return resposta(200, '', 'https://www.threads.com/login/');
    if (url.startsWith('https://www.instagram.com/') || url.startsWith('https://www.facebook.com/')) return resposta(200, paginaDePerfil('Instagram'), url);
    return resposta(404, '', url);
  };
  const env = comBusca ? { SERPER_API_KEY: 'chave-ficticia' } : {};
  return { fetch, env, chamadas };
}

test('levantamento junta diretorio, conferencia e troca de rede sem chave de busca', async () => {
  const { fetch, env, chamadas } = redeFicticia();
  const relatorio = await levantarPerfis({ nome: 'Marina Exemplo' }, { fetch, env, pausa: 0, dormir: async () => {}, agora: () => new Date('2026-12-01T13:00:00Z') });
  assert.equal(relatorio.gerado_em, '2026-12-01T13:00:00.000Z');
  assert.deepEqual(relatorio.canais.find(canal => canal.canal === 'busca'), { canal: 'busca', estado: 'sem_chave' });
  assert.ok(relatorio.pendencias.some(item => /nfpr=1/.test(item)));
  const porUrl = Object.fromEntries(relatorio.perfis.map(item => [item.url, item]));
  const facebook = porUrl['https://www.facebook.com/marina.exemplo'];
  assert.equal(facebook.grafia, 'exata');
  assert.equal(facebook.conferencia, 'existe');
  assert.ok(facebook.achado_por.includes('diretório público do Facebook'));
  const instagram = porUrl['https://www.instagram.com/marina.exemplo/'];
  assert.ok(instagram.achado_por.includes('conferência do usuário candidato') || instagram.achado_por.includes('mesmo usuário em outra rede'));
  assert.equal(porUrl['https://www.facebook.com/mariana.exemplo.77'].grafia, 'variante');
  assert.equal(porUrl['https://github.com/marinaexemplo'], undefined, 'candidato com outro nome fica fora');
  assert.equal(relatorio.perfis[0].grafia, 'exata');
  assert.equal(chamadas.some(url => url.includes('serper')), false);
  assert.equal(chamadas.filter(url => url === 'https://www.instagram.com/mariana.exemplo.77/').length, 0, 'homônimo não vira candidato em outra rede');
});

test('levantamento usa a busca por API, o Gravatar e marca ancora forte', async () => {
  const { fetch, env } = redeFicticia({ comBusca: true });
  const relatorio = await levantarPerfis({ nome: 'Marina Exemplo', email: 'marinaexemplo@example.test' }, { fetch, env, pausa: 0, dormir: async () => {} });
  const busca = relatorio.canais.find(canal => canal.canal === 'busca');
  assert.equal(busca.fonte, 'serper');
  assert.ok(busca.consultas.some(item => item.consulta.startsWith('site:instagram.com') && item.perfis === 1));
  assert.ok(busca.consultas.some(item => item.consulta === '"marinaexemplo@example.test"'));
  const instagram = relatorio.perfis.find(item => item.url === 'https://www.instagram.com/marinaexemplo/');
  assert.ok(instagram.achado_por.some(achado => achado.startsWith('busca serper: site:instagram.com')));
  assert.equal(instagram.conferencia, 'existe');
  assert.equal(instagram.ancora_forte, false, 'usuário igual ao nome não é âncora forte');
  const github = relatorio.perfis.find(item => item.url === 'https://github.com/marina-dev');
  assert.equal(github.ancora_forte, true);
  assert.ok(github.achado_por[0].startsWith('Gravatar'));
  assert.equal(relatorio.perfis.some(item => item.url.startsWith('javascript')), false);
  assert.equal(JSON.stringify(relatorio).includes('chave-ficticia'), false);
});

test('visao geral valida fontes, escapa texto e so cria links http', () => {
  const dados = JSON.parse(readFileSync(exemplo, 'utf8'));
  assert.equal(validarVisaoGeral(dados).size, 3);
  const html = renderizarHtml(dados);
  assert.match(html, /Visão geral criada pela RatarIA/);
  assert.match(html, /Content-Security-Policy/);
  assert.match(html, /<h2>1\. Perfis com a grafia exata/);
  const markdown = renderizarMarkdown(dados);
  assert.match(markdown, /^# Visão geral: Marina Exemplo/);
  assert.match(markdown, /\| Rede A \| Marina Exemplo \|/);
  const hostil = { ...dados, resumo: '<script>alert(1)</script> [clique](javascript:alert(1)) [ok](https://ok.example.invalid/a?b=1&c=2)' };
  const seguro = renderizarHtml(hostil);
  assert.equal(seguro.includes('<script>alert'), false);
  assert.equal(/href="javascript/i.test(seguro), false);
  assert.match(seguro, /href="https:\/\/ok\.example\.invalid\/a\?b=1&amp;c=2"/);
  assert.throws(() => validarVisaoGeral({ ...dados, secoes: [{ titulo: 'x', itens: [{ texto: 'y', fontes: ['f9'] }] }] }), /f9/);
  assert.throws(() => validarVisaoGeral({ ...dados, fontes: [{ id: 'f1', url: 'ftp://x' }] }), /fonte inválida/);
  assert.throws(() => validarVisaoGeral({ consulta: 'x' }), /resumo/);
});

test('linha de comando: ajuda, erros de uso e visao geral em arquivo privado', context => {
  const run = args => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  const ajuda = run(['--help']);
  assert.equal(ajuda.status, 0);
  assert.match(ajuda.stdout, /perfis.*visao-geral/s);
  assert.equal(run([]).status, 0);
  assert.equal(run(['--version']).stdout.trim(), JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version);
  assert.equal(run(['desconhecido']).status, 2);
  assert.equal(run(['perfis']).status, 2);
  assert.equal(run(['perfis', '--nome', 'X', '--redes', 'orkut']).status, 2);
  assert.equal(run(['--flag-que-nao-existe']).status, 2);
  const semChave = spawnSync(process.execPath, [script, 'buscar', '--consulta', 'x'], { encoding: 'utf8', env: { PATH: process.env.PATH } });
  assert.equal(semChave.status, 1);
  assert.match(semChave.stderr, /SERPER_API_KEY/);
  const directory = mkdtempSync(path.join(tmpdir(), 'rataria-pessoas-'));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  const html = path.join(directory, 'v.html');
  const md = path.join(directory, 'v.md');
  const gerado = run(['visao-geral', '--entrada', exemplo, '--html', html, '--md', md]);
  assert.equal(gerado.status, 0, gerado.stderr);
  assert.match(readFileSync(html, 'utf8'), /Marina Exemplo/);
  assert.match(readFileSync(md, 'utf8'), /## Fontes/);
  if (process.platform !== 'win32') assert.equal(statSync(html).mode & 0o077, 0);
  const invalido = path.join(directory, 'invalido.json');
  writeFileSync(invalido, JSON.stringify({ consulta: 'x', resumo: 'y', secoes: 'nao' }));
  assert.equal(run(['visao-geral', '--entrada', invalido]).status, 1);
  const variantes = JSON.parse(run(['variantes', '--nome', 'Ana Lima', '--telefone', '(19) 98765-4321']).stdout);
  assert.equal(variantes.telefone.uf, 'SP');
});
