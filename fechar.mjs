/**
 * Fecha o jogo com senha para o GitHub Pages. Só o que sai daqui (index.html e jogo.bin) vai para o ar.
 * Uso: LOGINS='nome:senha,nome:senha' node fechar.mjs <caminho do jogo em um arquivo>
 * As senhas e o jogo aberto nunca entram neste repositório.
 */
import { createHash, randomBytes, webcrypto as wc } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const VOLTAS = 1_000_000, logins = (process.env.LOGINS ?? '').split(',').filter(Boolean).map((x) => { const i = x.indexOf(':'); return [x.slice(0, i).trim().toLowerCase(), x.slice(i + 1)]; });
if (!logins.length || logins.some(([u, s]) => !u || !s) || !process.argv[2]) throw new Error('faltou LOGINS ou o caminho do jogo');
const b64 = (x) => Buffer.from(x).toString('base64'), txt = (s) => new TextEncoder().encode(s);
const fecha = async (chave, dados) => { const iv = randomBytes(12); return Buffer.concat([iv, Buffer.from(await wc.subtle.encrypt({ name: 'AES-GCM', iv }, chave, dados))]); };

const mestra = randomBytes(32), sal = randomBytes(16);
const jogo = await fecha(await wc.subtle.importKey('raw', mestra, 'AES-GCM', false, ['encrypt']), gzipSync(readFileSync(process.argv[2]), { level: 9 }));
const portas = [];
for (const [nome, senha] of logins) {
  const base = await wc.subtle.importKey('raw', txt(`${nome}\0${senha}`), 'PBKDF2', false, ['deriveKey']);
  const k = await wc.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: VOLTAS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  portas.push(b64(await fecha(k, txt(JSON.stringify({ nome: nome.padEnd(32), chave: b64(mestra) })))));
}
const dados = { sal: b64(sal), voltas: VOLTAS, portas, versao: createHash('sha256').update(jogo).digest('hex').slice(0, 12) };
const pagina = readFileSync(new URL('./entrada.html', import.meta.url), 'utf8');
if (!pagina.includes('/*DADOS*/null')) throw new Error('entrada.html perdeu o lugar dos dados');
writeFileSync(new URL('./index.html', import.meta.url), pagina.replace('/*DADOS*/null', () => JSON.stringify(dados)));
writeFileSync(new URL('./jogo.bin', import.meta.url), jogo);
console.log(`fechado para ${logins.length} pessoas: jogo.bin com ${(jogo.length / 1024).toFixed(0)} KB`);
