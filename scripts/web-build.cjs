// Build web com identificador de versão: publica dist/version.json e embute o mesmo id no bundle.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const id = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) || new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
// --clear: o cache do Metro guarda o id do build anterior e a faixa "Tem uma versão nova" nunca sairia da tela.
const result = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--clear', ...process.argv.slice(2)], {
  stdio: 'inherit', shell: true, env: { ...process.env, EXPO_PUBLIC_BUILD_ID: id },
});
if (result.status !== 0) process.exit(result.status ?? 1);
const bundles = path.join(__dirname, '..', 'dist', '_expo');
if (!fs.readdirSync(bundles, { recursive: true }).some(file => /\.js$/.test(file) && fs.readFileSync(path.join(bundles, file), 'utf8').includes(id))) {
  console.error(`O id ${id} não entrou no bundle: build interrompido.`); process.exit(1);
}
fs.writeFileSync(path.join(__dirname, '..', 'dist', 'version.json'), JSON.stringify({ version: id }) + '\n');
console.log(`version.json gravado: ${id}`);
