import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'vite';

// Keep the preview usable over HTTP and in its self-contained offline snapshot.
const directory = path.dirname(fileURLToPath(import.meta.url));
export async function buildWorkbenchControls() {
  await build({
    configFile: false,
    publicDir: false,
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      outDir: directory,
      emptyOutDir: false,
      lib: {
        entry: path.join(directory, 'workbench-controls.tsx'),
        name: 'AISEEWorkbenchControls',
        formats: ['iife'],
        fileName: () => 'workbench-ui.js',
        cssFileName: 'workbench-ui',
      },
    },
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildWorkbenchControls();
  const characters = JSON.parse(await readFile(path.join(directory, 'characters.json'), 'utf8'));
  const embedded = characters.map(({ id, title, variants, identity, motion }) => {
    const previewMotion = motion && { src: motion.src, start: motion.start, duration: motion.duration };
    return { id, title, variants, identity, motion: previewMotion };
  });
  let html = await readFile(path.join(directory, 'index.html'), 'utf8');
  html = html.replace(/(<script id="character-variants" type="application\/json">)[\s\S]*?(<\/script>)/,
    (_, start, end) => start + JSON.stringify(embedded).replace(/</g, '\\u003c') + end);
  await writeFile(path.join(directory, 'index.html'), html);

  let offline = html.replace(/<link[^>]*data-aisee-typography="karla"[^>]*>\s*/, '');
  for (const [file, tag] of [['workbench-ui.css', 'style'], ['workbench-ui.js', 'script']]) {
    const external = tag === 'style' ? `<link rel="stylesheet" href="${file}">` : `<script src="${file}"></script>`;
    const contents = await readFile(path.join(directory, file), 'utf8');
    offline = offline.replace(external, () => `<${tag}>${contents.replaceAll('</script', '<\\/script')}</${tag}>`);
  }
  const workbenchCss = await readFile(path.join(directory, 'workbench.css'), 'utf8');
  const workbenchJs = await readFile(path.join(directory, 'workbench.js'), 'utf8');
  offline = offline.replace('<link rel="stylesheet" href="workbench.css">', () => '<style>' + workbenchCss + '</style>');
  offline = offline.replace('<script src="workbench.js"></script>', () => '<script>' + workbenchJs + '</script>');
  const galleryCss = await readFile(path.join(directory, 'character-gallery.css'), 'utf8');
  const interactionsJs = await readFile(path.join(directory, 'character-interactions.js'), 'utf8');
  offline = offline.replace('<link rel="stylesheet" href="character-gallery.css">', () => '<style>' + galleryCss + '</style>');
  offline = offline.replace('<script src="character-interactions.js"></script>', () => '<script>' + interactionsJs + '</script>');
  const pilotJs = await readFile(path.join(directory, 'violet-pilot.js'), 'utf8');
  offline = offline.replace('<script src="violet-pilot.js"></script>', () => '<script>' + pilotJs + '</script>');
  for (const src of ['motion/v52-actions.js', 'motion/gallery-preview.js']) {
    const script = await readFile(path.join(directory, src), 'utf8');
    offline = offline.replace(`<script src="${src}"></script>`, () => '<script>' + script + '</script>');
  }
  const font = await readFile(path.resolve(directory, '../../fonts/Karla-VariableFont_wght.ttf'));
  offline = offline.replace('../../fonts/Karla-VariableFont_wght.ttf', 'data:font/ttf;base64,' + font.toString('base64'));
  for (const src of new Set(characters.flatMap(c => c.variants.map(v => v.src)).filter(Boolean))) {
    const bytes = await readFile(path.join(directory, src));
    offline = offline.replaceAll(src, 'data:image/png;base64,' + bytes.toString('base64'));
  }
  for (const src of new Set(characters.flatMap(c => [...c.variants.map(v => v.svg), c.identity?.socialAvatar.src, c.identity?.accountAvatar.src, c.motion?.src]).filter(Boolean))) {
    const bytes = await readFile(path.join(directory, src));
    offline = offline.replaceAll(src, 'data:image/svg+xml;base64,' + bytes.toString('base64'));
  }
  const output = path.resolve(directory, '../../work/characters-samples-2026-11-13/AISEE-Characters-preview.html');
  await mkdir(path.dirname(output), { recursive:true });
  await writeFile(output, offline);
  console.log('Updated character data and offline preview:', output);
}
