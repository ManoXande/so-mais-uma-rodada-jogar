/**
 * Põe uma versão nova no ar. Uso, nesta pasta: node publicar.mjs [caminho do JOGAR.html]
 * Fecha o jogo, faz commit e push, e espera a página servir o arquivo novo. Não pede senha. Se falhar no meio, rode de novo.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url)), jogo = resolve(process.argv[2] ?? resolve(aqui, '../so-mais-uma-rodada/JOGAR.html')), ENDERECO = 'https://manoxande.github.io/so-mais-uma-rodada-jogar/';
const git = (...a) => execFileSync('git', a, { cwd: aqui, encoding: 'utf8' }).trim();
const sujo = git('status', '--porcelain').split('\n').filter((l) => l && !l.endsWith(' jogo.dat')); if (sujo.length) throw new Error(`há mudança sem commit aqui, confira antes:\n${sujo.join('\n')}`);
git('pull', '--ff-only', '-q');
execFileSync(process.execPath, ['fechar.mjs', jogo], { cwd: aqui, stdio: 'inherit' });
git('add', 'jogo.dat'); git('commit', '-q', '-m', `versão nova do jogo, ${new Date().toLocaleString('pt-BR')}`); git('push', '-q', 'origin', 'HEAD:main');
console.log(`enviado: ${git('rev-parse', '--short', 'HEAD')}. Esperando a página…`);
const meu = readFileSync(resolve(aqui, 'jogo.dat'));
for (let i = 0; i < 36; i++) {
  const r = await fetch(`${ENDERECO}jogo.dat?conferir=${Date.now()}`).catch(() => null);
  if (r?.ok && Buffer.from(await r.arrayBuffer()).equals(meu)) { console.log(`no ar: ${ENDERECO}`); process.exit(0); }
  await new Promise((f) => setTimeout(f, 5000));
}
console.error('o push foi feito, mas a página ainda serve a versão anterior. Veja https://github.com/ManoXande/so-mais-uma-rodada-jogar/deployments'); process.exit(1);
