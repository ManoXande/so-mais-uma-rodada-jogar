/**
 * Fecha o jogo com senha para o GitHub Pages: escreve o jogo.dat, que o index.html abre.
 * Versão nova:    node fechar.mjs <jogo em um arquivo>          (não pede senha; quem está conectado continua)
 * Mudar logins:   LOGINS='nome:senha,nome:senha' node fechar.mjs <jogo em um arquivo>
 * As senhas e o jogo aberto nunca entram neste repositório. A chave do jogo fica fora dele, em ~/.so-mais-uma-rodada/chave.json.
 * O sal não muda: trocar a senha de alguém desconecta só essa pessoa. Mudar o nome de alguém deixa para trás a carreira dela.
 */
import { randomBytes, webcrypto as wc } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';

const VOLTAS = 1_000_000, logins = (process.env.LOGINS ?? '').split(',').filter(Boolean).map((x) => { const i = x.indexOf(':'); return [x.slice(0, i).trim().toLowerCase(), x.slice(i + 1)]; });
if (logins.some(([u, s]) => !u || !s)) throw new Error('LOGINS é nome:senha,nome:senha');
if (!process.argv[2]) throw new Error('faltou o caminho do jogo');
const arquivo = new URL('./jogo.dat', import.meta.url), pasta = join(homedir(), '.so-mais-uma-rodada'), cofre = join(pasta, 'chave.json');
const b64 = (x) => Buffer.from(x).toString('base64'), txt = (s) => new TextEncoder().encode(s), ou = (f) => { try { return f(); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
const aes = (x, uso) => wc.subtle.importKey('raw', x, 'AES-GCM', false, [uso]);
const fecha = async (chave, dados) => { const iv = randomBytes(12); return Buffer.concat([iv, Buffer.from(await wc.subtle.encrypt({ name: 'AES-GCM', iv }, chave, dados))]); };
const abre = async (chave, x) => Buffer.from(await wc.subtle.decrypt({ name: 'AES-GCM', iv: x.subarray(0, 12) }, chave, x.subarray(12)));

const antes = ou(() => { const x = readFileSync(arquivo), n = x.readUInt32BE(0); return { ...JSON.parse(x.subarray(4, 4 + n).toString()), jogo: x.subarray(4 + n) }; });
const guardada = ou(() => Buffer.from(JSON.parse(readFileSync(cofre, 'utf8')).chave, 'base64'));
const sal = antes ? Buffer.from(antes.sal, 'base64') : randomBytes(16);
let mestra = guardada, portas = antes?.portas;
if (logins.length) {
  mestra = randomBytes(32); portas = [];
  for (const [nome, senha] of logins) {
    const base = await wc.subtle.importKey('raw', txt(`${nome}\0${senha}`), 'PBKDF2', false, ['deriveKey']);
    const k = await wc.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: VOLTAS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    portas.push(b64(await fecha(k, txt(JSON.stringify({ nome: nome.padEnd(32), chave: b64(mestra) })))));
  }
} else {
  if (!antes || !guardada) throw new Error(`sem ${cofre} ou sem jogo.dat: refaça os logins com LOGINS`);
  await abre(await aes(guardada, 'decrypt'), antes.jogo).catch(() => { throw new Error('a chave guardada não abre o jogo.dat de hoje: refaça os logins com LOGINS'); });
}

const aberto = readFileSync(process.argv[2]); if (!aberto.includes('<head>') || !aberto.includes('id="jogo"')) throw new Error('este arquivo não parece o JOGAR.html');
const jogo = await fecha(await aes(mestra, 'encrypt'), gzipSync(aberto, { level: 9 }));
if (!gunzipSync(await abre(await aes(mestra, 'decrypt'), jogo)).equals(aberto)) throw new Error('o jogo fechado não abre igual');
if (logins.length) { mkdirSync(pasta, { recursive: true }); writeFileSync(cofre, JSON.stringify({ chave: b64(mestra) })); }
// um arquivo só, com as portas na frente do jogo: a página nunca junta portas de uma versão com o jogo de outra
const portaria = Buffer.from(JSON.stringify({ sal: b64(sal), voltas: VOLTAS, portas })), tamanho = Buffer.alloc(4); tamanho.writeUInt32BE(portaria.length);
writeFileSync(arquivo, Buffer.concat([tamanho, portaria, jogo]));
console.log(`fechado para ${portas.length} pessoas: jogo.dat com ${(jogo.length / 1024).toFixed(0)} KB`);
