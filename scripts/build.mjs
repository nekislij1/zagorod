import { transform } from 'esbuild';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { basename } from 'node:path';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = (file) => readFile(file, 'utf8');
const source = await read('index.html');
const scripts = [...source.matchAll(/<script defer src="([\w.-]+\.js)"><\/script>/g)];
if (!scripts.length || !source.includes('href="style.css"')) {
  throw new Error('Проверьте подключения CSS и JS в index.html');
}

async function minify(input, loader) {
  const { code } = await transform(input, { loader, minify: true, target: 'es2020', charset: 'utf8' });
  const hash = createHash('sha256').update(code).digest('hex').slice(0, 12);
  return { name: `site.${hash}.${loader}`, code };
}

const js = await Promise.all(scripts.map(([, file]) => read(file)));
const style = await minify(await read('style.css'), 'css');
const script = await minify(js.join('\n'), 'js');
let html = source.replace('href="style.css"', `href="${style.name}"`);
for (const [index, [tag]] of scripts.entries()) {
  html = html.replace(tag, index === 0 ? `<script defer src="${script.name}"></script>` : '');
}

await mkdir('dist', { recursive: true });
await cp('assets', 'dist/assets', {
  recursive: true,
  filter: (file) => /^(assets|responsive|OFL\.txt)$|\.(woff2|webp|avif)$/.test(basename(file)),
});
await cp('.nojekyll', 'dist/.nojekyll');
await writeFile('dist/' + style.name, style.code);
await writeFile('dist/' + script.name, script.code);
await writeFile('dist/index.html', html);
for (const name of await readdir('dist')) {
  if (/^site\.[0-9a-f]{12}\.(js|css)$/.test(name) && name !== style.name && name !== script.name) {
    await unlink('dist/' + name);
  }
}
