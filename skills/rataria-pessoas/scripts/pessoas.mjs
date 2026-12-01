#!/usr/bin/env node
// RatarIA Pessoas: perfis públicos de uma pessoa e visão geral no formato da Visão geral
// criada por IA do Google. Sem dependências; requer Node.js 18.3+.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

export const VERSAO = '0.2.0';
export const AGENTE = `Mozilla/5.0 (compatible; RatarIA-pessoas/${VERSAO}; +https://github.com/clxxxy/ratar-ia)`;
const PAUSA_PADRAO = 2500;
const TEMPO_LIMITE = 20000;
const LIMITE_CABECALHO = 131072;
const LIMITE_CORPO = 6_000_000;
const PARTICULAS = new Set(['de', 'da', 'das', 'do', 'dos', 'e', 'del', 'della', 'di', 'du', 'la', 'le', 'van', 'von', 'y']);
const CAIXAS_DE_SETOR = new Set([
  'contato', 'contatos', 'contact', 'info', 'informacao', 'informacoes', 'hello', 'oi', 'ola', 'sac', 'atendimento',
  'comercial', 'vendas', 'venda', 'sales', 'financeiro', 'finance', 'faturamento', 'cobranca', 'compras', 'marketing',
  'mkt', 'rh', 'hr', 'suporte', 'support', 'help', 'ajuda', 'admin', 'adm', 'administrativo', 'office', 'escritorio',
  'mail', 'email', 'noreply', 'naoresponda', 'team', 'equipe', 'geral', 'secretaria', 'diretoria', 'juridico',
  'imprensa', 'press', 'eventos', 'reservas', 'reserva', 'recepcao', 'concierge', 'booking', 'reservations',
  'ouvidoria', 'parcerias', 'partners', 'news', 'newsletter', 'contabilidade', 'fiscal',
]);

// Tabela pública de códigos nacionais da Anatel: região de cada DDD.
const DDD = {
  '11': ['São Paulo e região metropolitana', 'SP'], '12': ['São José dos Campos e Vale do Paraíba', 'SP'],
  '13': ['Santos e Baixada Santista', 'SP'], '14': ['Bauru e região', 'SP'],
  '15': ['Sorocaba e região', 'SP'], '16': ['Ribeirão Preto e região', 'SP'],
  '17': ['São José do Rio Preto e região', 'SP'], '18': ['Presidente Prudente e região', 'SP'],
  '19': ['Campinas e região', 'SP'], '21': ['Rio de Janeiro e região metropolitana', 'RJ'],
  '22': ['Campos dos Goytacazes e região', 'RJ'], '24': ['Volta Redonda, Petrópolis e região', 'RJ'],
  '27': ['Vitória e região', 'ES'], '28': ['Cachoeiro de Itapemirim e região', 'ES'],
  '31': ['Belo Horizonte e região metropolitana', 'MG'], '32': ['Juiz de Fora e região', 'MG'],
  '33': ['Governador Valadares e região', 'MG'], '34': ['Uberlândia e região', 'MG'],
  '35': ['Poços de Caldas, Varginha e região', 'MG'], '37': ['Divinópolis e região', 'MG'],
  '38': ['Montes Claros e região', 'MG'], '41': ['Curitiba e região metropolitana', 'PR'],
  '42': ['Ponta Grossa e região', 'PR'], '43': ['Londrina e região', 'PR'],
  '44': ['Maringá e região', 'PR'], '45': ['Foz do Iguaçu, Cascavel e região', 'PR'],
  '46': ['Francisco Beltrão, Pato Branco e região', 'PR'], '47': ['Joinville, Blumenau e região', 'SC'],
  '48': ['Florianópolis e região', 'SC'], '49': ['Chapecó, Lages e região', 'SC'],
  '51': ['Porto Alegre e região metropolitana', 'RS'], '53': ['Pelotas e região', 'RS'],
  '54': ['Caxias do Sul e região', 'RS'], '55': ['Santa Maria e região', 'RS'],
  '61': ['Brasília e entorno', 'DF'], '62': ['Goiânia e região', 'GO'],
  '63': ['Palmas e todo o estado', 'TO'], '64': ['Rio Verde e região', 'GO'],
  '65': ['Cuiabá e região', 'MT'], '66': ['Rondonópolis e região', 'MT'],
  '67': ['Campo Grande e todo o estado', 'MS'], '68': ['Rio Branco e todo o estado', 'AC'],
  '69': ['Porto Velho e todo o estado', 'RO'], '71': ['Salvador e região metropolitana', 'BA'],
  '73': ['Ilhéus, Itabuna e região', 'BA'], '74': ['Juazeiro e região', 'BA'],
  '75': ['Feira de Santana e região', 'BA'], '77': ['Vitória da Conquista, Barreiras e região', 'BA'],
  '79': ['Aracaju e todo o estado', 'SE'], '81': ['Recife, Caruaru e região', 'PE'],
  '82': ['Maceió e todo o estado', 'AL'], '83': ['João Pessoa e todo o estado', 'PB'],
  '84': ['Natal e todo o estado', 'RN'], '85': ['Fortaleza e região metropolitana', 'CE'],
  '86': ['Teresina e região', 'PI'], '87': ['Petrolina, Garanhuns e região', 'PE'],
  '88': ['Juazeiro do Norte, Sobral e região', 'CE'], '89': ['Picos e região', 'PI'],
  '91': ['Belém e região metropolitana', 'PA'], '92': ['Manaus e região', 'AM'],
  '93': ['Santarém e região', 'PA'], '94': ['Marabá e região', 'PA'],
  '95': ['Boa Vista e todo o estado', 'RR'], '96': ['Macapá e todo o estado', 'AP'],
  '97': ['interior do Amazonas', 'AM'], '98': ['São Luís e região', 'MA'],
  '99': ['Imperatriz e região', 'MA'],
};

// ---------------------------------------------------------------- texto

export function semAcento(texto) {
  return String(texto ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '');
}

export function normalizar(texto) {
  return semAcento(texto).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const palavras = texto => normalizar(texto).split(' ').filter(Boolean);
const essenciais = texto => palavras(texto).filter(palavra => !PARTICULAS.has(palavra));

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function desescapar(texto) {
  return String(texto ?? '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (inteiro, codigo) => {
    if (codigo[0] === '#') {
      const numero = codigo[1].toLowerCase() === 'x' ? parseInt(codigo.slice(2), 16) : parseInt(codigo.slice(1), 10);
      return Number.isInteger(numero) && numero > 0 && numero < 0x110000 ? String.fromCodePoint(numero) : inteiro;
    }
    return ENTIDADES[codigo.toLowerCase()] ?? inteiro;
  });
}

const limpar = texto => desescapar(String(texto ?? '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

function atributo(atributos, nome) {
  const encontrado = String(atributos).match(new RegExp(`(?:^|\\s)${nome}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return encontrado ? desescapar(encontrado[1] ?? encontrado[2] ?? encontrado[3] ?? '') : '';
}

function meta(html, propriedade) {
  for (const [, atributos] of String(html).matchAll(/<meta\b([^>]*)>/gi)) {
    const nome = atributo(atributos, 'property') || atributo(atributos, 'name');
    if (nome.toLowerCase() === propriedade) return limpar(atributo(atributos, 'content'));
  }
  return '';
}

const tituloDaPagina = html => limpar((String(html).match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]);

// Distância de edição com transposição (Damerau-Levenshtein restrita).
function distancia(a, b) {
  const linhas = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j += 1) linhas[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      linhas[i][j] = Math.min(linhas[i - 1][j] + 1, linhas[i][j - 1] + 1, linhas[i - 1][j - 1] + custo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) linhas[i][j] = Math.min(linhas[i][j], linhas[i - 2][j - 2] + 1);
    }
  }
  return linhas[a.length][b.length];
}

const parecida = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && distancia(a, b) <= (Math.max(a.length, b.length) >= 7 ? 2 : 1));

// exata: mesmas palavras; contem: o nome exibido tem todas as palavras pedidas; variante: grafia
// próxima (Luis e Luiz); outra: nome diferente; sem_nome: perfil sem nome exibido.
export function compararGrafia(consulta, exibido) {
  const pedido = essenciais(consulta);
  const visto = essenciais(exibido);
  if (!pedido.length || !visto.length) return 'sem_nome';
  if (pedido.join(' ') === visto.join(' ')) return 'exata';
  if (pedido.every(palavra => visto.includes(palavra))) return 'contem';
  if (pedido.every(palavra => visto.some(outra => parecida(palavra, outra)))) return 'variante';
  if (parecida(pedido[0], visto[0]) && parecida(pedido.at(-1), visto.at(-1))) return 'variante';
  return 'outra';
}

// ---------------------------------------------------------------- entrada

export function variantesDoNome(nome) {
  const original = String(nome ?? '').replace(/\s+/g, ' ').trim();
  if (!original) throw new Error('Informe o nome da pessoa.');
  if (original.length > 120) throw new Error('Nome longo demais: use até 120 caracteres.');
  const nucleo = original.split(' ').filter(parte => !PARTICULAS.has(normalizar(parte)));
  const lista = [original, semAcento(original), nucleo.join(' ')];
  if (nucleo.length > 2) lista.push(`${nucleo[0]} ${nucleo.at(-1)}`, `${nucleo[0]} ${nucleo.at(-2)}`);
  return [...new Set(lista.filter(Boolean))];
}

export function usuarioDoEmail(email) {
  const texto = String(email ?? '').trim().toLowerCase();
  const arroba = texto.lastIndexOf('@');
  if (arroba < 1) return '';
  const local = texto.slice(0, arroba).split('+')[0];
  return /^[a-z0-9][a-z0-9._-]{1,62}[a-z0-9]$/.test(local) ? local : '';
}

// O usuário do e-mail só é pista forte quando tem algo além do nome (número, apelido) e não é
// caixa de setor: "ana.jardim82" identifica mais que "ana.jardim", que serve a qualquer homônimo.
export function usuarioDistintivo(usuario, nome) {
  if (!usuario || usuario.length < 6 || usuario.length > 64) return false;
  const partes = usuario.split(/[._-]+/).filter(Boolean);
  if (partes.some(parte => CAIXAS_DE_SETOR.has(parte.replace(/\d+/g, '')))) return false;
  const letras = (usuario.match(/[a-z]/g) || []).length;
  const digitos = (usuario.match(/\d/g) || []).length;
  if (letras < 3 || digitos > 4) return false;
  let resto = usuario;
  for (const palavra of palavras(nome).sort((a, b) => b.length - a.length)) resto = resto.split(palavra).join('');
  return resto.replace(/[._-]/g, '').length > 0;
}

export function candidatosDeUsuario(nome, { usuarioEmail = '', extras = [] } = {}) {
  const todas = palavras(nome);
  const nucleo = todas.filter(palavra => !PARTICULAS.has(palavra));
  const lista = [];
  const incluir = valor => {
    const usuario = String(valor ?? '').toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (usuario.length >= 3 && usuario.length <= 30) lista.push(usuario);
  };
  for (const extra of [usuarioEmail, ...extras]) incluir(extra);
  if (nucleo.length) {
    const [primeiro] = nucleo;
    const ultimo = nucleo.at(-1);
    if (nucleo.length > 1) {
      incluir(primeiro + ultimo);
      incluir(`${primeiro}.${ultimo}`);
      incluir(`${primeiro}_${ultimo}`);
      incluir(ultimo + primeiro);
      incluir(primeiro[0] + ultimo);
    } else incluir(primeiro);
    incluir(todas.join(''));
    incluir(nucleo.join(''));
    incluir(nucleo.join('.'));
    if (nucleo.length > 2) {
      const penultimo = nucleo.at(-2);
      incluir(primeiro + penultimo);
      incluir(`${primeiro}.${penultimo}`);
    }
  }
  return [...new Set(lista)].slice(0, 12);
}

export function analisarTelefone(telefone) {
  const bruto = String(telefone ?? '').trim();
  const digitos = bruto.replace(/\D/g, '');
  if (!digitos) return null;
  if (bruto.startsWith('+') && !digitos.startsWith('55')) return { pais: 'exterior', regiao: 'número estrangeiro', formatos: [`+${digitos}`] };
  const nacional = digitos.startsWith('55') && digitos.length >= 12 ? digitos.slice(2) : digitos;
  if (nacional.length !== 10 && nacional.length !== 11) return { pais: 'desconhecido', regiao: '', formatos: [] };
  const ddd = nacional.slice(0, 2);
  const numero = nacional.slice(2);
  const corte = numero.length === 9 ? 5 : 4;
  const local = `${numero.slice(0, corte)}-${numero.slice(corte)}`;
  const area = DDD[ddd];
  return {
    pais: 'BR', ddd, uf: area?.[1] ?? '',
    regiao: area ? `DDD ${ddd}, ${area[0]} (${area[1]})` : `DDD ${ddd}`,
    formatos: [`+55 ${ddd} ${local}`, `(${ddd}) ${local}`],
  };
}

// ---------------------------------------------------------------- perfis por URL

export const REDES_CONFERIVEIS = {
  instagram: { rotulo: 'Instagram', url: usuario => `https://www.instagram.com/${usuario}/`, valido: /^(?!\.)(?!.*\.\.)[a-z0-9._]{1,30}(?<!\.)$/ },
  facebook: { rotulo: 'Facebook', url: usuario => `https://www.facebook.com/${usuario}`, valido: /^[a-z0-9.]{5,50}$/ },
  threads: { rotulo: 'Threads', url: usuario => `https://www.threads.com/@${usuario}`, valido: /^(?!\.)(?!.*\.\.)[a-z0-9._]{1,30}(?<!\.)$/ },
  youtube: { rotulo: 'YouTube', url: usuario => `https://www.youtube.com/@${usuario}`, valido: /^[a-z0-9._-]{3,30}$/ },
  github: { rotulo: 'GitHub', url: usuario => `https://github.com/${usuario}`, valido: /^(?!-)(?!.*--)[a-z0-9-]{1,39}(?<!-)$/ },
};

export const ROTULOS = {
  ...Object.fromEntries(Object.entries(REDES_CONFERIVEIS).map(([rede, dados]) => [rede, dados.rotulo])),
  linkedin: 'LinkedIn', tiktok: 'TikTok', x: 'X', kwai: 'Kwai', pinterest: 'Pinterest',
};

const RESERVADOS = {
  facebook: new Set(['public', 'login', 'login.php', 'recover', 'help', 'watch', 'policies', 'privacy', 'legal', 'pages',
    'groups', 'marketplace', 'gaming', 'events', 'l.php', 'r.php', 'reg', 'sharer', 'sharer.php', 'dialog', 'plugins',
    'settings', 'notes', 'photo', 'photo.php', 'photos', 'directory', 'home.php', 'messages', 'notifications', 'friends',
    'bookmarks', 'stories', 'reel', 'reels', 'video', 'videos', 'hashtag', 'search', 'share', 'about', 'terms', 'cookies',
    'campaign', 'ads', 'business', 'careers', 'fundraisers', 'lite', 'mobile', 'permalink.php', 'story.php', 'media',
    'places', 'profile.php', 'people', 'checkpoint', 'privacy_center', 'games', 'apps', 'saved', 'memories', 'live',
    'jobs', 'offers', 'community', 'facebook', 'meta', 'instagram', 'whatsapp']),
  instagram: new Set(['p', 'reel', 'reels', 'explore', 'stories', 'accounts', 'tv', 'direct', 'about', 'developer',
    'legal', 'web', 'privacy', 'terms', 'challenge', 'emails', 'session', 'ar', 'api', 'instagram']),
  x: new Set(['home', 'search', 'intent', 'i', 'share', 'hashtag', 'explore', 'settings', 'login', 'signup', 'tos',
    'privacy', 'messages', 'notifications', 'compose', 'x', 'twitter']),
  github: new Set(['features', 'topics', 'search', 'login', 'join', 'orgs', 'marketplace', 'about', 'pricing',
    'enterprise', 'sponsors', 'settings', 'notifications', 'explore', 'collections', 'events', 'trending', 'apps',
    'security', 'site', 'customer-stories', 'readme', 'github']),
  pinterest: new Set(['pin', 'search', 'ideas', 'today', 'business', 'settings', 'login', '_']),
};

function perfil(rede, usuario) {
  const limpo = String(usuario ?? '').toLowerCase();
  const definicao = REDES_CONFERIVEIS[rede];
  if (definicao && !definicao.valido.test(limpo)) return null;
  if (!limpo || RESERVADOS[rede]?.has(limpo)) return null;
  const url = definicao ? definicao.url(limpo)
    : rede === 'tiktok' ? `https://www.tiktok.com/@${limpo}`
      : rede === 'x' ? `https://x.com/${limpo}`
        : rede === 'kwai' ? `https://www.kwai.com/@${limpo}`
          : rede === 'pinterest' ? `https://www.pinterest.com/${limpo}/`
            : null;
  return url ? { rede, usuario: limpo, url } : null;
}

export function urlDePerfilFacebook(endereco, { subcaminho = false } = {}) {
  let url;
  try { url = new URL(desescapar(endereco), 'https://www.facebook.com'); } catch { return null; }
  if (!/^((www|m|web|mbasic|pt-br|[a-z]{2}-[a-z]{2})\.)?facebook\.com$/i.test(url.hostname)) return null;
  const partes = url.pathname.split('/').filter(Boolean);
  if (partes[0] === 'people' && partes.length >= 3) return { rede: 'facebook', usuario: '', url: `https://www.facebook.com/people/${partes[1]}/${partes[2]}` };
  if (partes[0] === 'profile.php' && /^\d+$/.test(url.searchParams.get('id') || '')) {
    return { rede: 'facebook', usuario: '', url: `https://www.facebook.com/profile.php?id=${url.searchParams.get('id')}` };
  }
  if (partes.length === 1 || (subcaminho && partes.length > 1)) {
    const encontrado = /^[A-Za-z0-9.]{5,50}$/.test(partes[0] || '') ? perfil('facebook', partes[0]) : null;
    return encontrado;
  }
  return null;
}

export function perfilDeUrl(endereco) {
  let url;
  try { url = new URL(endereco); } catch { return null; }
  if (!/^https?:$/.test(url.protocol)) return null;
  const host = url.hostname.toLowerCase().replace(/^(www|m|mobile|web|[a-z]{2}|[a-z]{2}-[a-z]{2})\./, '');
  const partes = url.pathname.split('/').filter(Boolean).map(parte => { try { return decodeURIComponent(parte); } catch { return parte; } });
  const [primeiro = '', segundo = ''] = partes;
  if (host === 'instagram.com') return perfil('instagram', primeiro);
  if (host === 'facebook.com') return urlDePerfilFacebook(endereco, { subcaminho: true });
  if (host === 'threads.net' || host === 'threads.com') return primeiro.startsWith('@') ? perfil('threads', primeiro.slice(1)) : null;
  if (host === 'youtube.com') {
    if (primeiro.startsWith('@')) return perfil('youtube', primeiro.slice(1));
    if (['channel', 'c', 'user'].includes(primeiro) && segundo) return { rede: 'youtube', usuario: '', url: `https://www.youtube.com/${primeiro}/${encodeURIComponent(segundo)}` };
    return null;
  }
  if (host === 'tiktok.com') return primeiro.startsWith('@') ? perfil('tiktok', primeiro.slice(1)) : null;
  if (host === 'x.com' || host === 'twitter.com') return /^\w{1,15}$/.test(primeiro) ? perfil('x', primeiro) : null;
  if (host.endsWith('linkedin.com')) {
    return primeiro === 'in' && segundo ? { rede: 'linkedin', usuario: segundo.toLowerCase(), url: `https://www.linkedin.com/in/${encodeURIComponent(segundo)}` } : null;
  }
  if (host === 'github.com') return partes.length === 1 ? perfil('github', primeiro) : null;
  if (host === 'kwai.com') return primeiro.startsWith('@') ? perfil('kwai', primeiro.slice(1)) : null;
  if (/^pinterest\.[a-z.]+$/.test(host)) return partes.length === 1 && /^\w{3,30}$/.test(primeiro) ? perfil('pinterest', primeiro) : null;
  return null;
}

export function nomeDoTitulo(titulo) {
  let nome = limpar(titulo);
  nome = nome.replace(/\s*\(@[^)]*\).*$/, '');
  nome = nome.replace(/^@[\w.]+\s*[•·|].*$/, '');
  nome = nome.split(/\s+[|•·–—-]\s+/)[0];
  nome = nome.replace(/\s+(on|no|em|na)\s+(Instagram|Facebook|TikTok|X|Threads|LinkedIn|YouTube)\b.*$/i, '');
  nome = nome.replace(/\s+(Facebook|Instagram|LinkedIn|TikTok|YouTube|Threads)$/i, '');
  return nome.trim();
}

const TITULO_GENERICO = /^(instagram|facebook|threads|youtube|github|tiktok)$|log ?in|entrar|cadastr|sign ?up|erro\b|error|not found|n[ãa]o encontrad|p[áa]gina n[ãa]o/i;
const NAO_EXISTE = /page isn.t available|content isn.t available|couldn.t find this account|this account doesn.t exist|p[áa]gina n[ãa]o est[áa] dispon[íi]vel|conte[úu]do n[ãa]o est[áa] dispon[íi]vel/i;
const MURO = /\/(accounts\/)?login|\/checkpoint|\/challenge|\/signup|\/auth\b/i;

export function nomeExibido(rede, html) {
  if (rede === 'github') {
    const nome = limpar((String(html).match(/itemprop="name"[^>]*>([\s\S]*?)</i) || [])[1]);
    if (nome) return nome;
  }
  return nomeDoTitulo(meta(html, 'og:title') || tituloDaPagina(html));
}

// existe: a página pública mostra o perfil; nao_existe: a rede diz que não existe; nao_verificavel:
// muro de login, bloqueio ou página sem título. Instagram, Facebook e Threads só confirmam que existe.
export function classificarPerfil(rede, usuario, { status, url = '', texto = '' }) {
  if (status === 404 || status === 410) return { situacao: 'nao_existe', nome: '' };
  if (typeof status !== 'number' || status >= 500 || [401, 403, 429, 999].includes(status)) {
    return { situacao: 'nao_verificavel', nome: '', motivo: `http_${status}` };
  }
  const cabecalho = `${meta(texto, 'og:title')} ${tituloDaPagina(texto)} ${meta(texto, 'description')}`;
  if (NAO_EXISTE.test(cabecalho)) return { situacao: 'nao_existe', nome: '' };
  let caminho = '';
  try { caminho = new URL(url).pathname; } catch { caminho = ''; }
  if (MURO.test(caminho)) return { situacao: 'nao_verificavel', nome: '', motivo: 'muro_de_login' };
  if (rede === 'tiktok' && !String(texto).toLowerCase().includes(`"uniqueid":"${usuario.toLowerCase()}"`)) {
    return { situacao: 'nao_verificavel', nome: '', motivo: 'sem_titulo' };
  }
  const titulo = meta(texto, 'og:title') || tituloDaPagina(texto);
  const nome = nomeExibido(rede, texto);
  if (titulo && titulo.toLowerCase().replace(/\s/g, '').includes(usuario.toLowerCase())) return { situacao: 'existe', nome };
  if (nome && !TITULO_GENERICO.test(nome)) return { situacao: 'existe', nome };
  return { situacao: 'nao_verificavel', nome: '', motivo: 'sem_titulo' };
}

export function lerDiretorioFacebook(html) {
  const encontrados = new Map();
  for (const [, atributos, interno] of String(html).matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const encontrado = urlDePerfilFacebook(atributo(atributos, 'href'));
    if (!encontrado) continue;
    const nome = limpar(atributo(atributos, 'title') || atributo(atributos, 'aria-label') || interno);
    if (!nome || nome.length > 120 || /^(ver fotos|see photos|ver perfil|view profile|seguir|follow)$/i.test(nome)) continue;
    if (!encontrados.has(encontrado.url)) encontrados.set(encontrado.url, { ...encontrado, nome });
  }
  return [...encontrados.values()];
}

export const urlDoDiretorioFacebook = nome => `https://www.facebook.com/public/${String(nome).trim().split(/\s+/).map(encodeURIComponent).join('-')}`;

// ---------------------------------------------------------------- rede

// Páginas de perfil: node:https com limite de cabeçalho maior que o do fetch (o YouTube passa de
// 16 KB). Segue até 5 redirecionamentos e lê até 6 MB. Mesmo formato de resposta do fetch.
export function baixarPagina(endereco, { headers = {} } = {}, restantes = 5) {
  return new Promise((resolve, reject) => {
    let url;
    try { url = new URL(endereco); } catch (erro) { reject(erro); return; }
    const modulo = url.protocol === 'https:' ? https : url.protocol === 'http:' ? http : null;
    if (!modulo) { reject(new Error('Protocolo não suportado.')); return; }
    const pedido = modulo.get(url, { headers, maxHeaderSize: LIMITE_CABECALHO, timeout: TEMPO_LIMITE }, resposta => {
      const status = resposta.statusCode ?? 0;
      const destino = resposta.headers.location;
      if ([301, 302, 303, 307, 308].includes(status) && destino && restantes > 0) {
        resposta.resume();
        resolve(baixarPagina(new URL(destino, url).href, { headers }, restantes - 1));
        return;
      }
      const partes = [];
      let total = 0;
      const concluir = () => {
        const texto = Buffer.concat(partes).toString('utf8');
        resolve({ status, ok: status >= 200 && status < 300, url: url.href, text: async () => texto, json: async () => JSON.parse(texto) });
      };
      resposta.on('data', parte => {
        total += parte.length;
        if (total <= LIMITE_CORPO) partes.push(parte);
        else resposta.destroy();
      });
      resposta.on('end', concluir);
      resposta.on('close', concluir);
      resposta.on('error', reject);
    });
    pedido.on('timeout', () => pedido.destroy(new Error('Tempo esgotado.')));
    pedido.on('error', reject);
  });
}

async function baixar(url, { fetch = baixarPagina, cabecalhos = {} } = {}) {
  const resposta = await fetch(url, {
    headers: { 'User-Agent': AGENTE, 'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.6', ...cabecalhos },
    redirect: 'follow',
    signal: AbortSignal.timeout(TEMPO_LIMITE),
  });
  return { status: resposta.status, url: resposta.url || url, texto: await resposta.text() };
}

export const FONTES_DE_BUSCA = {
  serper: ['SERPER_API_KEY'],
  tavily: ['TAVILY_API_KEY'],
  brave: ['BRAVE_API_KEY', 'BRAVE_SEARCH_API_KEY'],
};

export function escolherFonte(env = process.env) {
  const preferida = env.RATARIA_BUSCA;
  if (preferida && !FONTES_DE_BUSCA[preferida]) throw new Error('RATARIA_BUSCA aceita serper, tavily ou brave.');
  for (const fonte of preferida ? [preferida] : Object.keys(FONTES_DE_BUSCA)) {
    const variavel = FONTES_DE_BUSCA[fonte].find(nome => env[nome]);
    if (variavel) return { fonte, chave: env[variavel] };
  }
  return null;
}

export async function buscarWeb({ termo, dominio = '' }, { fonte, chave, fetch = globalThis.fetch, quantidade = 10 }) {
  const consulta = dominio ? `site:${dominio} ${termo}` : termo;
  const sinal = AbortSignal.timeout(TEMPO_LIMITE);
  let resposta;
  if (fonte === 'serper') {
    resposta = await fetch('https://google.serper.dev/search', {
      method: 'POST', signal: sinal,
      headers: { 'X-API-KEY': chave, 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: consulta, gl: 'br', hl: 'pt-br', num: quantidade, autocorrect: false }),
    });
  } else if (fonte === 'tavily') {
    const corpo = { api_key: chave, query: termo, max_results: quantidade, search_depth: 'basic' };
    if (dominio) corpo.include_domains = [dominio.split('/')[0]];
    resposta = await fetch('https://api.tavily.com/search', {
      method: 'POST', signal: sinal,
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
    });
  } else if (fonte === 'brave') {
    const parametros = new URLSearchParams({ q: consulta, count: String(Math.min(quantidade, 20)), country: 'BR', search_lang: 'pt-br', spellcheck: '0' });
    resposta = await fetch(`https://api.search.brave.com/res/v1/web/search?${parametros}`, {
      signal: sinal, headers: { Accept: 'application/json', 'X-Subscription-Token': chave },
    });
  } else {
    throw new Error('Fonte de busca desconhecida: use serper, tavily ou brave.');
  }
  if (!resposta.ok) throw new Error(`A busca ${fonte} respondeu HTTP ${resposta.status}.`);
  const dados = await resposta.json();
  const itens = fonte === 'serper' ? dados.organic : fonte === 'tavily' ? dados.results : dados.web?.results;
  return (Array.isArray(itens) ? itens : [])
    .map(item => ({ titulo: limpar(item.title), url: String(item.link || item.url || ''), trecho: limpar(item.snippet || item.content || item.description) }))
    .filter(item => /^https?:\/\//i.test(item.url));
}

export function consultasDeBusca(nome, { telefone = null, email = '', cidade = '' } = {}) {
  const exato = `"${String(nome).trim()}"`;
  const lista = ['instagram.com', 'facebook.com', 'linkedin.com/in', 'tiktok.com', 'x.com', 'youtube.com', 'threads.com']
    .map(dominio => ({ termo: exato, dominio }));
  lista.push({ termo: exato });
  if (cidade) lista.push({ termo: `${exato} "${cidade}"` });
  if (email) lista.push({ termo: `"${String(email).trim()}"` });
  for (const formato of telefone?.formatos ?? []) lista.push({ termo: `"${formato}"` });
  return lista;
}

export async function consultarGravatar(email, { fetch = globalThis.fetch, env = process.env } = {}) {
  const hash = createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex');
  const cabecalhos = { Accept: 'application/json', 'User-Agent': AGENTE };
  if (env.GRAVATAR_API_KEY) cabecalhos.Authorization = `Bearer ${env.GRAVATAR_API_KEY}`;
  const resposta = await fetch(`https://api.gravatar.com/v3/profiles/${hash}`, { headers: cabecalhos, signal: AbortSignal.timeout(TEMPO_LIMITE) });
  if (resposta.status === 404) return { encontrado: false };
  if (!resposta.ok) return { encontrado: false, erro: `http_${resposta.status}` };
  const dados = await resposta.json();
  return {
    encontrado: true,
    nome: limpar(dados.display_name), local: limpar(dados.location), cargo: limpar(dados.job_title), empresa: limpar(dados.company),
    perfil: /^https:\/\//.test(dados.profile_url || '') ? dados.profile_url : '',
    contas: (Array.isArray(dados.verified_accounts) ? dados.verified_accounts : [])
      .filter(conta => /^https?:\/\//.test(conta?.url || ''))
      .map(conta => ({ servico: limpar(conta.service_label || conta.service_type), url: conta.url })),
  };
}

// ---------------------------------------------------------------- levantamento

const ORDEM_GRAFIA = { exata: 0, contem: 1, variante: 2, sem_nome: 3, outra: 4 };
const ORDEM_REDE = ['instagram', 'facebook', 'linkedin', 'tiktok', 'x', 'threads', 'youtube', 'github', 'kwai', 'pinterest'];

export async function levantarPerfis(entrada, opcoes = {}) {
  const { nome, email = '', telefone = '', usuarios = [], cidade = '' } = entrada;
  const {
    env = process.env, pausa = PAUSA_PADRAO, semBusca = false,
    redes = Object.keys(REDES_CONFERIVEIS), dormir = ms => new Promise(resolve => setTimeout(resolve, ms)), agora = () => new Date(),
  } = opcoes;
  // Um fetch injetado (testes) atende páginas e APIs; sem ele, páginas vão por node:https e APIs pelo fetch.
  const paginas = opcoes.fetch ?? baixarPagina;
  const fetch = opcoes.fetch ?? globalThis.fetch;
  const variantes = variantesDoNome(nome);
  const consulta = variantes[0];
  const usuarioEmail = usuarioDoEmail(email);
  const fone = telefone ? analisarTelefone(telefone) : null;
  const candidatos = candidatosDeUsuario(consulta, { usuarioEmail, extras: usuarios });
  const relatorio = {
    schema_version: 1, consulta, gerado_em: agora().toISOString(), variantes, candidatos,
    ancoras: {}, canais: [], perfis: [], conferencias: {}, pendencias: [],
  };
  if (usuarioEmail) relatorio.ancoras.usuario_do_email = { usuario: usuarioEmail, distintivo: usuarioDistintivo(usuarioEmail, consulta) };
  if (fone) relatorio.ancoras.telefone = { pais: fone.pais, regiao: fone.regiao };

  const filas = new Map();
  const naFila = (url, tarefa) => {
    const host = new URL(url).host;
    const resultado = (filas.get(host) ?? Promise.resolve()).then(tarefa);
    filas.set(host, resultado.catch(() => {}).then(() => dormir(pausa)));
    return resultado;
  };
  const perfis = new Map();
  const registrar = (encontrado, { achado, nome: nomeVisto = '', trecho = '', forte = false }) => {
    if (!encontrado) return;
    const atual = perfis.get(encontrado.url) ?? { ...encontrado, rotulo: ROTULOS[encontrado.rede] ?? encontrado.rede, nome: '', achado_por: [], conferencia: 'nao_conferido', ancora_forte: false };
    if (nomeVisto && !atual.nome) atual.nome = nomeVisto;
    if (trecho && !atual.trecho) atual.trecho = trecho.slice(0, 240);
    if (!atual.achado_por.includes(achado)) atual.achado_por.push(achado);
    atual.ancora_forte ||= forte;
    perfis.set(encontrado.url, atual);
  };

  // 1. Diretório público do Facebook: lista os perfis com o nome pesquisado, sem login.
  const diretorio = urlDoDiretorioFacebook(consulta);
  try {
    const pagina = await naFila(diretorio, () => baixar(diretorio, { fetch: paginas }));
    const caminho = new URL(pagina.url).pathname;
    if (pagina.status !== 200 || MURO.test(caminho)) {
      relatorio.canais.push({ canal: 'diretorio_facebook', estado: 'bloqueado', http: pagina.status });
    } else {
      const lista = lerDiretorioFacebook(pagina.texto);
      for (const item of lista) registrar(item, { achado: 'diretório público do Facebook', nome: item.nome });
      relatorio.canais.push({ canal: 'diretorio_facebook', estado: 'ok', perfis: lista.length, url: diretorio });
    }
  } catch (erro) {
    relatorio.canais.push({ canal: 'diretorio_facebook', estado: 'erro', detalhe: erro.name || 'erro' });
  }

  // 2. Busca por API, quando há chave: índice com perfis de Instagram, LinkedIn, TikTok e X.
  const fonte = semBusca ? null : escolherFonte(env);
  if (!fonte) {
    relatorio.canais.push({ canal: 'busca', estado: semBusca ? 'desligada' : 'sem_chave' });
    relatorio.pendencias.push('Sem busca por API: Instagram, LinkedIn, TikTok e X só aparecem por um índice de busca. Use o navegador do operador (Google com &nfpr=1) ou configure SERPER_API_KEY, TAVILY_API_KEY ou BRAVE_API_KEY.');
  } else {
    const feitas = [];
    for (const pedido of consultasDeBusca(consulta, { telefone: fone, email, cidade })) {
      const texto = pedido.dominio ? `site:${pedido.dominio} ${pedido.termo}` : pedido.termo;
      try {
        const resultados = await buscarWeb(pedido, { ...fonte, fetch });
        let achados = 0;
        for (const item of resultados) {
          const encontrado = perfilDeUrl(item.url);
          if (!encontrado) continue;
          achados += 1;
          const trecho = item.trecho.toLowerCase();
          const forte = Boolean((email && trecho.includes(email.trim().toLowerCase())) || fone?.formatos.some(formato => trecho.includes(formato.slice(-9))));
          registrar(encontrado, { achado: `busca ${fonte.fonte}: ${texto}`, nome: nomeDoTitulo(item.titulo), trecho: item.trecho, forte });
        }
        feitas.push({ consulta: texto, resultados: resultados.length, perfis: achados });
      } catch (erro) {
        feitas.push({ consulta: texto, erro: erro.message.replace(fonte.chave, '***') });
      }
    }
    relatorio.canais.push({ canal: 'busca', estado: 'ok', fonte: fonte.fonte, consultas: feitas });
  }

  // 3. Gravatar pelo e-mail: contas que o próprio titular verificou.
  if (email) {
    try {
      const gravatar = await consultarGravatar(email, { fetch, env });
      relatorio.canais.push({ canal: 'gravatar', estado: gravatar.encontrado ? 'ok' : (gravatar.erro ?? 'nao_encontrado'), contas: gravatar.contas?.length ?? 0 });
      if (gravatar.encontrado) {
        relatorio.ancoras.gravatar = { nome: gravatar.nome, local: gravatar.local, cargo: gravatar.cargo, empresa: gravatar.empresa };
        for (const conta of gravatar.contas) registrar(perfilDeUrl(conta.url), { achado: `Gravatar (conta verificada: ${conta.servico})`, forte: true });
      }
    } catch (erro) {
      relatorio.canais.push({ canal: 'gravatar', estado: 'erro', detalhe: erro.name || 'erro' });
    }
  }

  // 4. Conferência das URLs públicas: candidatos e, em cada rede conferível, o mesmo usuário dos
  // perfis já achados com o nome pedido (quem usa um usuário numa rede costuma repeti-lo).
  const usuariosAchados = [...perfis.values()]
    .filter(item => item.usuario && ['exata', 'contem'].includes(compararGrafia(consulta, item.nome)))
    .map(item => item.usuario);
  const aConferir = [];
  for (const rede of redes.filter(item => REDES_CONFERIVEIS[item])) {
    for (const usuario of new Set([...candidatos, ...usuariosAchados])) {
      const alvo = perfil(rede, usuario);
      if (alvo) aConferir.push(alvo);
    }
  }
  const contagem = {};
  await Promise.all(aConferir.map(alvo => naFila(alvo.url, async () => {
    let situacao;
    try {
      situacao = classificarPerfil(alvo.rede, alvo.usuario, await baixar(alvo.url, { fetch: paginas }));
    } catch (erro) {
      situacao = { situacao: 'nao_verificavel', nome: '', motivo: erro.name || 'erro' };
    }
    contagem[alvo.rede] ??= { existe: 0, nao_existe: 0, nao_verificavel: 0 };
    contagem[alvo.rede][situacao.situacao] += 1;
    const conhecido = perfis.get(alvo.url);
    if (situacao.situacao === 'existe') {
      const origem = candidatos.includes(alvo.usuario) ? 'conferência do usuário candidato' : 'mesmo usuário em outra rede';
      registrar(alvo, { achado: conhecido ? 'URL pública conferida' : origem, nome: situacao.nome });
      const atual = perfis.get(alvo.url);
      atual.conferencia = 'existe';
      if (situacao.nome) atual.nome = situacao.nome;
    } else if (conhecido) {
      conhecido.conferencia = situacao.situacao;
    }
  })));
  relatorio.conferencias = contagem;

  // 5. Consolidação: grafia, âncoras e ordem.
  const ancoraEmail = relatorio.ancoras.usuario_do_email;
  for (const item of perfis.values()) {
    item.grafia = compararGrafia(consulta, item.nome);
    if (ancoraEmail?.distintivo && item.usuario === ancoraEmail.usuario) item.ancora_forte = true;
  }
  const soCandidato = item => item.achado_por.every(achado => achado === 'conferência do usuário candidato' || achado === 'mesmo usuário em outra rede');
  relatorio.perfis = [...perfis.values()]
    .filter(item => item.conferencia !== 'nao_existe' && !(soCandidato(item) && item.grafia === 'outra'))
    .sort((a, b) => (ORDEM_GRAFIA[a.grafia] - ORDEM_GRAFIA[b.grafia]) || (ORDEM_REDE.indexOf(a.rede) - ORDEM_REDE.indexOf(b.rede)));
  if (!relatorio.perfis.some(item => item.grafia === 'exata')) relatorio.pendencias.push('Nenhum perfil com a grafia exata nos canais usados.');
  relatorio.pendencias.push('TikTok, LinkedIn e X não são conferidos sem login: valem pelo título do índice de busca ou pelo navegador do operador.');
  return relatorio;
}

// ---------------------------------------------------------------- visão geral

const escapar = texto => String(texto ?? '').replace(/[&<>"']/g, caractere => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[caractere]);
const dominio = endereco => { try { return new URL(endereco).hostname.replace(/^www\./, ''); } catch { return ''; } };

function emLinha(texto) {
  return escapar(texto)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
}

export function validarVisaoGeral(dados) {
  const problemas = [];
  if (!dados || typeof dados !== 'object') throw new Error('A visão geral precisa ser um objeto JSON.');
  if (typeof dados.consulta !== 'string' || !dados.consulta.trim()) problemas.push('consulta ausente');
  if (typeof dados.resumo !== 'string' || !dados.resumo.trim()) problemas.push('resumo ausente');
  if (!Array.isArray(dados.secoes)) problemas.push('secoes deve ser uma lista');
  const fontes = new Map((Array.isArray(dados.fontes) ? dados.fontes : []).map(fonte => [fonte?.id, fonte]));
  for (const fonte of fontes.values()) {
    if (!fonte?.id || !/^https?:\/\//.test(fonte.url || '')) problemas.push(`fonte inválida: ${fonte?.id ?? '?'}`);
  }
  for (const secao of Array.isArray(dados.secoes) ? dados.secoes : []) {
    if (typeof secao?.titulo !== 'string' || !Array.isArray(secao.itens)) { problemas.push('seção sem título ou itens'); continue; }
    for (const item of secao.itens) {
      if (typeof item?.texto !== 'string') problemas.push(`item sem texto em "${secao.titulo}"`);
      for (const id of item?.fontes ?? []) if (!fontes.has(id)) problemas.push(`fonte não declarada: ${id}`);
    }
  }
  for (const item of Array.isArray(dados.perfis) ? dados.perfis : []) {
    if (!/^https?:\/\//.test(item?.url || '')) problemas.push('perfil sem URL http(s)');
  }
  if (problemas.length) throw new Error(`Visão geral inválida: ${problemas.join('; ')}.`);
  return fontes;
}

export function renderizarMarkdown(dados) {
  const fontes = validarVisaoGeral(dados);
  const linhas = [`# Visão geral: ${dados.consulta}`, ''];
  if (dados.sugestao) linhas.push(`> Você quis dizer: *${dados.sugestao}*`, '');
  linhas.push('✦ Visão geral criada pela RatarIA', '', dados.resumo, '');
  dados.secoes.forEach((secao, indice) => {
    linhas.push(`## ${indice + 1}. ${secao.titulo}`, '');
    for (const item of secao.itens) {
      const links = (item.fontes ?? []).map(id => `[${dominio(fontes.get(id).url)}](${fontes.get(id).url})`).join(', ');
      linhas.push(`- ${item.rotulo ? `**${item.rotulo}:** ` : ''}${item.texto}${links ? ` (${links})` : ''}`);
    }
    linhas.push('');
  });
  if (dados.perfis?.length) {
    linhas.push('## Perfis encontrados', '', '| Rede | Nome exibido | Perfil | Grafia | Nível | Como foi achado |', '| --- | --- | --- | --- | --- | --- |');
    for (const item of dados.perfis) {
      const celula = valor => String(valor ?? '').replace(/\|/g, '/');
      linhas.push(`| ${celula(item.rede)} | ${celula(item.nome)} | [${celula(item.usuario || dominio(item.url))}](${item.url}) | ${celula(item.grafia)} | ${celula(item.nivel)} | ${celula(item.achado_por)} |`);
    }
    linhas.push('');
  }
  if (dados.pergunta_final) linhas.push(dados.pergunta_final, '');
  if (fontes.size) {
    linhas.push('## Fontes', '');
    let numero = 1;
    for (const fonte of fontes.values()) linhas.push(`${numero++}. [${fonte.titulo || dominio(fonte.url)}](${fonte.url})${fonte.trecho ? `: ${fonte.trecho}` : ''}`);
    linhas.push('');
  }
  linhas.push(`_Gerada em ${dados.gerado_em ?? 'data não informada'}. O nome sozinho não identifica a pessoa; confira as fontes._`, '');
  return linhas.join('\n');
}

const BRILHO = '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f8df7"/><stop offset=".55" stop-color="#8f6cf0"/><stop offset="1" stop-color="#e7799a"/></linearGradient></defs><path fill="url(#g)" d="M12 1.5c.7 5.6 4.9 9.8 10.5 10.5-5.6.7-9.8 4.9-10.5 10.5C11.3 16.9 7.1 12.7 1.5 12 7.1 11.3 11.3 7.1 12 1.5z"/></svg>';

export function renderizarHtml(dados) {
  const fontes = validarVisaoGeral(dados);
  const chips = ids => {
    const lista = (ids ?? []).map(id => fontes.get(id)).filter(Boolean);
    if (!lista.length) return '';
    const [primeira] = lista;
    const extra = lista.length > 1 ? ` +${lista.length - 1}` : '';
    return ` <a class="chip" href="${escapar(primeira.url)}" target="_blank" rel="noopener noreferrer">${escapar(dominio(primeira.url))}${primeira.titulo ? ` · ${escapar(primeira.titulo.slice(0, 28))}${primeira.titulo.length > 28 ? '…' : ''}` : ''}${extra}</a>`;
  };
  const secoes = dados.secoes.map((secao, indice) => `
      <h2>${indice + 1}. ${emLinha(secao.titulo)}</h2>
      ${secao.texto ? `<p>${emLinha(secao.texto)}</p>` : ''}
      <ul>${secao.itens.map(item => `
        <li>${item.rotulo ? `<strong>${emLinha(item.rotulo)}:</strong> ` : ''}${emLinha(item.texto)}${chips(item.fontes)}</li>`).join('')}
      </ul>`).join('');
  const perfis = dados.perfis?.length ? `
      <h2>Perfis encontrados</h2>
      <table>
        <thead><tr><th>Rede</th><th>Nome exibido</th><th>Perfil</th><th>Grafia</th><th>Nível</th><th>Como foi achado</th></tr></thead>
        <tbody>${dados.perfis.map(item => `
          <tr><td>${escapar(item.rede)}</td><td>${escapar(item.nome)}</td><td><a href="${escapar(item.url)}" target="_blank" rel="noopener noreferrer">${escapar(item.usuario ? `@${item.usuario}` : dominio(item.url))}</a></td><td>${escapar(item.grafia)}</td><td>${escapar(item.nivel)}</td><td>${escapar(Array.isArray(item.achado_por) ? item.achado_por.join('; ') : item.achado_por)}</td></tr>`).join('')}
        </tbody>
      </table>` : '';
  const lateral = [...fontes.values()].map(fonte => `
      <a class="fonte" href="${escapar(fonte.url)}" target="_blank" rel="noopener noreferrer">
        <span class="dominio">${escapar(dominio(fonte.url))}</span>
        <span class="titulo">${escapar(fonte.titulo || dominio(fonte.url))}</span>
        ${fonte.trecho ? `<span class="trecho">${escapar(fonte.trecho)}</span>` : ''}
      </a>`).join('');
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<title>Visão geral: ${escapar(dados.consulta)}</title>
<style>
  :root { color-scheme: dark; --fundo: #1f1f1f; --texto: #e3e3e3; --suave: #9aa0a6; --borda: #3c4043; --link: #8ab4f8; --chip: #303134; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--fundo); color: var(--texto); font: 16px/1.62 "Google Sans", Roboto, "Segoe UI", Arial, sans-serif; }
  .pagina { max-width: 1120px; margin: 0 auto; padding: 28px 24px 40px; display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 20px 36px; }
  .busca { grid-column: 1 / -1; border: 1px solid #5f6368; border-radius: 28px; padding: 12px 22px; font-size: 18px; }
  .sugestao { grid-column: 1 / -1; margin: 0; font-size: 18px; color: #bdc1c6; }
  .sugestao em { color: var(--link); }
  .cabecalho { display: flex; align-items: center; gap: 10px; font-weight: 500; margin: 0 0 14px; }
  .cabecalho svg { width: 26px; height: 26px; }
  h2 { font-size: 21px; font-weight: 500; margin: 26px 0 6px; }
  ul { padding-left: 22px; margin: 6px 0; }
  li { margin: 10px 0; }
  a { color: var(--link); text-decoration: none; }
  a:hover, a:focus-visible { text-decoration: underline; }
  .chip { display: inline-block; background: var(--chip); color: #c4c7c5; border-radius: 16px; padding: 1px 10px; font-size: 13px; margin-left: 4px; white-space: nowrap; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; margin-top: 6px; }
  th, td { text-align: left; padding: 8px 6px; border-bottom: 1px solid var(--borda); vertical-align: top; }
  th { color: var(--suave); font-weight: 500; }
  .lateral { border: 1px solid var(--borda); border-radius: 16px; padding: 6px 12px; align-self: start; }
  .fonte { display: block; padding: 10px 2px; border-bottom: 1px solid var(--borda); color: var(--texto); }
  .fonte:last-child { border-bottom: 0; }
  .fonte span { display: block; }
  .dominio { font-size: 12px; color: var(--suave); }
  .titulo { font-size: 14px; }
  .trecho { font-size: 12px; color: var(--suave); }
  .pergunta { margin-top: 22px; }
  .rodape { grid-column: 1 / -1; color: var(--suave); font-size: 13px; border-top: 1px solid var(--borda); padding-top: 12px; }
  @media (max-width: 860px) { .pagina { grid-template-columns: 1fr; } }
</style>
</head>
<body>
  <main class="pagina">
    <div class="busca">${escapar(dados.consulta)}</div>
    ${dados.sugestao ? `<p class="sugestao">Você quis dizer: <em>${escapar(dados.sugestao)}</em></p>` : ''}
    <section>
      <p class="cabecalho">${BRILHO}Visão geral criada pela RatarIA</p>
      <p>${emLinha(dados.resumo)}</p>${secoes}${perfis}
      ${dados.pergunta_final ? `<p class="pergunta">${emLinha(dados.pergunta_final)}</p>` : ''}
    </section>
    <aside class="lateral" aria-label="Fontes">${lateral || '<p class="trecho">Sem fontes declaradas.</p>'}
    </aside>
    <p class="rodape">Gerada em ${escapar(dados.gerado_em ?? 'data não informada')} a partir de ${fontes.size} fonte(s) pública(s). O nome sozinho não identifica a pessoa; confira cada fonte antes de usar.</p>
  </main>
</body>
</html>
`;
}

// ---------------------------------------------------------------- linha de comando

const AJUDA = `RatarIA Pessoas ${VERSAO}

Uso: node pessoas.mjs <comando> [opções]

  perfis       --nome "Nome" [--email e] [--telefone t] [--usuario u]... [--cidade c]
               [--entrada pedido.json] [--saida perfis.json] [--sem-busca] [--redes instagram,facebook]
  diretorio    --nome "Nome"               perfis do diretório público do Facebook
  conferir     --rede <rede> --usuario u... URL pública: existe, nao_existe ou nao_verificavel
  buscar       --consulta '"Nome"' [--site instagram.com]   requer chave de busca
  gravatar     --email e                   contas verificadas pelo titular no Gravatar
  variantes    --nome "Nome" [--email e] [--telefone t]
  visao-geral  --entrada visao-geral.json [--html saida.html] [--md saida.md]

Redes conferíveis: ${Object.keys(REDES_CONFERIVEIS).join(', ')}.
Busca por API: SERPER_API_KEY, TAVILY_API_KEY ou BRAVE_API_KEY (RATARIA_BUSCA escolhe).
--entrada aceita {"nome", "email", "telefone", "usuarios", "cidade"} para não deixar dado pessoal
na linha de comando. Saída JSON; códigos: 0 ok, 1 falha, 2 argumentos inválidos.
`;

function escrever(conteudo, destino) {
  const texto = typeof conteudo === 'string' ? conteudo : `${JSON.stringify(conteudo, null, 2)}\n`;
  if (destino) writeFileSync(destino, texto, { mode: 0o600 });
  else process.stdout.write(texto);
}

export async function principal(argv = process.argv.slice(2), { fetch, env = process.env } = {}) {
  let analisado;
  try {
    analisado = parseArgs({
      args: argv, allowPositionals: true, strict: true,
      options: {
        nome: { type: 'string' }, email: { type: 'string' }, telefone: { type: 'string' }, cidade: { type: 'string' },
        usuario: { type: 'string', multiple: true }, rede: { type: 'string' }, redes: { type: 'string' },
        consulta: { type: 'string' }, site: { type: 'string' }, entrada: { type: 'string' }, saida: { type: 'string' },
        html: { type: 'string' }, md: { type: 'string' }, 'sem-busca': { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
      },
    });
  } catch (erro) {
    process.stderr.write(`RatarIA Pessoas: ${erro.message}\n`);
    return 2;
  }
  const { values: opcoes, positionals } = analisado;
  if (opcoes.version) { process.stdout.write(`${VERSAO}\n`); return 0; }
  if (opcoes.help || !positionals.length) { process.stdout.write(AJUDA); return 0; }
  const [comando] = positionals;
  const ler = arquivo => JSON.parse(readFileSync(path.resolve(arquivo), 'utf8'));
  try {
    const pedido = opcoes.entrada && comando !== 'visao-geral' ? ler(opcoes.entrada) : {};
    const nome = opcoes.nome ?? pedido.nome;
    const email = opcoes.email ?? pedido.email ?? '';
    const telefone = opcoes.telefone ?? pedido.telefone ?? '';
    if (comando === 'perfis') {
      if (!nome) throw new TypeError('Informe --nome ou --entrada com "nome".');
      const redes = opcoes.redes ? opcoes.redes.split(',').map(rede => rede.trim()).filter(Boolean) : undefined;
      for (const rede of redes ?? []) if (!REDES_CONFERIVEIS[rede]) throw new TypeError(`Rede não conferível: ${rede}.`);
      const relatorio = await levantarPerfis(
        { nome, email, telefone, usuarios: opcoes.usuario ?? pedido.usuarios ?? [], cidade: opcoes.cidade ?? pedido.cidade ?? '' },
        { fetch, env, semBusca: opcoes['sem-busca'], ...(redes ? { redes } : {}) },
      );
      escrever(relatorio, opcoes.saida);
    } else if (comando === 'diretorio') {
      if (!nome) throw new TypeError('Informe --nome.');
      const url = urlDoDiretorioFacebook(variantesDoNome(nome)[0]);
      const pagina = await baixar(url, { fetch: fetch ?? baixarPagina });
      escrever({ url, http: pagina.status, perfis: pagina.status === 200 ? lerDiretorioFacebook(pagina.texto) : [] }, opcoes.saida);
    } else if (comando === 'conferir') {
      const rede = opcoes.rede;
      if (!REDES_CONFERIVEIS[rede] || !opcoes.usuario?.length) throw new TypeError(`Informe --rede (${Object.keys(REDES_CONFERIVEIS).join(', ')}) e --usuario.`);
      const saida = [];
      for (const usuario of opcoes.usuario) {
        const alvo = perfil(rede, usuario);
        if (!alvo) { saida.push({ rede, usuario, situacao: 'usuario_invalido' }); continue; }
        saida.push({ ...alvo, ...classificarPerfil(rede, alvo.usuario, await baixar(alvo.url, { fetch: fetch ?? baixarPagina })) });
        await new Promise(resolve => setTimeout(resolve, PAUSA_PADRAO));
      }
      escrever(saida, opcoes.saida);
    } else if (comando === 'buscar') {
      if (!opcoes.consulta) throw new TypeError('Informe --consulta.');
      const fonte = escolherFonte(env);
      if (!fonte) throw new Error('Sem chave de busca: defina SERPER_API_KEY, TAVILY_API_KEY ou BRAVE_API_KEY no ambiente.');
      const resultados = await buscarWeb({ termo: opcoes.consulta, dominio: opcoes.site ?? '' }, { ...fonte, fetch: fetch ?? globalThis.fetch });
      escrever({ fonte: fonte.fonte, resultados: resultados.map(item => ({ ...item, perfil: perfilDeUrl(item.url) })) }, opcoes.saida);
    } else if (comando === 'gravatar') {
      if (!email) throw new TypeError('Informe --email.');
      escrever(await consultarGravatar(email, { fetch: fetch ?? globalThis.fetch, env }), opcoes.saida);
    } else if (comando === 'variantes') {
      if (!nome) throw new TypeError('Informe --nome.');
      const usuarioEmail = usuarioDoEmail(email);
      escrever({
        variantes: variantesDoNome(nome),
        candidatos: candidatosDeUsuario(nome, { usuarioEmail, extras: opcoes.usuario ?? [] }),
        usuario_do_email: usuarioEmail ? { usuario: usuarioEmail, distintivo: usuarioDistintivo(usuarioEmail, nome) } : null,
        telefone: telefone ? analisarTelefone(telefone) : null,
        diretorio_facebook: urlDoDiretorioFacebook(variantesDoNome(nome)[0]),
      }, opcoes.saida);
    } else if (comando === 'visao-geral') {
      if (!opcoes.entrada) throw new TypeError('Informe --entrada com o JSON da visão geral.');
      const dados = ler(opcoes.entrada);
      validarVisaoGeral(dados);
      if (opcoes.html) writeFileSync(opcoes.html, renderizarHtml(dados), { mode: 0o600 });
      if (opcoes.md) writeFileSync(opcoes.md, renderizarMarkdown(dados), { mode: 0o600 });
      if (!opcoes.html && !opcoes.md) process.stdout.write(renderizarMarkdown(dados));
      else escrever({ html: opcoes.html ?? null, md: opcoes.md ?? null });
    } else {
      throw new TypeError(`Comando desconhecido: ${comando}.`);
    }
    return 0;
  } catch (erro) {
    process.stderr.write(`RatarIA Pessoas: ${erro.message}\n`);
    return erro instanceof TypeError || erro instanceof SyntaxError ? 2 : 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = await principal();
}
