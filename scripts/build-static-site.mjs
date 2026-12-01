import { copyFile, cp, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const outputRoot = join(projectRoot, 'site');
const portalFile = join(projectRoot, 'aisee-design-system-preview.html');
const publishedRootEntries = [
  'aisee-agent-test',
  'aisee-design-system-preview.html',
  'aisee-tracking-eye.png',
  'aisee-tracking-eye.svg',
  'animated',
  'assets',
  'brand',
  'components',
  'docs',
  'engage',
  'engage-v3',
  'fonts',
  'legacy',
  'preview',
  'public',
  'screenshots',
  'ui_kits',
  'uploads'
];

await run('npm', ['run', 'tokens']);
await rm(outputRoot, { recursive: true, force: true });
await run('npx', ['vite', 'build', '--mode', 'docs']);
await rename(join(outputRoot, 'index.html'), join(outputRoot, 'docs-preview.html'));

// Keep the generated docs assets, then add the preserved standalone previews.
await mkdir(outputRoot, { recursive: true });

for (const name of publishedRootEntries) {
  await cp(join(projectRoot, name), join(outputRoot, name), {
    recursive: true,
    force: true
  });
}

// These legacy aliases still point to their former repository-root locations.
// The real files now live in legacy/source, so materialize them in the Pages
// artifact instead of leaving broken symlinks for tar to dereference.
const legacySourceAliases = [
  'aisee-tracking-eye.css',
  'colors_and_type.css',
  'my-account.css',
  'my-account.main.css',
  'my-account.usage.css',
  'styles.css',
  'support.js',
  'upgrade-v2.css',
  'upgrade-v3.css'
];
for (const name of legacySourceAliases) {
  const destination = join(outputRoot, 'legacy/pages', name);
  await rm(destination, { force: true });
  await copyFile(join(projectRoot, 'legacy/source', name), destination);
}

// The Logo Animation preview and portal delivery actions fetch this canonical
// TSX source at runtime; publish only that requested delivery file instead of
// copying the entire development source tree into Pages.
const logoAnimationSource = join(outputRoot, 'src/components/AiseeLogoAnimation.tsx');
await mkdir(dirname(logoAnimationSource), { recursive: true });
await copyFile(join(projectRoot, 'src/components/AiseeLogoAnimation.tsx'), logoAnimationSource);

const sharedTokenStyles = join(outputRoot, 'src/tokens/tokens.css');
await mkdir(dirname(sharedTokenStyles), { recursive: true });
await copyFile(join(projectRoot, 'src/tokens/tokens.css'), sharedTokenStyles);
const sharedTooltipStyles = join(outputRoot, 'src/styles/tooltip.css');
await mkdir(dirname(sharedTooltipStyles), { recursive: true });
await copyFile(join(projectRoot, 'src/styles/tooltip.css'), sharedTooltipStyles);

const artifactCleanup = await cleanArtifactTree(outputRoot);
if (artifactCleanup.danglingSymlinks.length) {
  console.log(`Removed ${artifactCleanup.danglingSymlinks.length} dangling symlink(s) from the Pages artifact:`);
  artifactCleanup.danglingSymlinks.forEach(name => console.log(`- ${name}`));
}

// Keep the portal iframe and these previews' scripts/styles on the same deploy,
// even when the browser still has files from the previous build cached.
const revision = encodeURIComponent(process.env.GITHUB_SHA?.slice(0, 12) || 'local');
const portal = (await readFile(portalFile, 'utf8'))
  .replace('</head>', `<meta name="aisee-preview-revision" content="${revision}">\n</head>`);
for (const name of ['index.html', 'aisee-design-system-preview.html']) {
  await writeFile(join(outputRoot, name), portal);
}
for (const name of ['brand/characters/index.html', 'components/Dialog/Dialog.html', 'components/AIseeInkCursor/AIseeInkCursor.html']) {
  const file = join(outputRoot, name);
  const html = (await readFile(file, 'utf8')).replace(
    /\b(src|href)="([^"?#]+\.(?:js|css))"/g,
    (_, attribute, path) => `${attribute}="${path}?preview=${revision}"`,
  );
  await writeFile(file, html);
}
await writeFile(join(outputRoot, '.nojekyll'), '');

console.log('Static design-system portal built in site/');

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: projectRoot,
      stdio: 'inherit',
      shell: process.platform === 'win32'
    });
    child.on('error', reject);
    child.on('exit', code => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(' ')} exited with code ${code}`));
    });
  });
}

async function cleanArtifactTree(root) {
  const danglingSymlinks = [];
  const metadataFiles = [];

  async function visit(directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      const entryPath = join(directory, entry.name);
      if (entry.name === '.DS_Store') {
        await rm(entryPath, { force: true });
        metadataFiles.push(entryPath.slice(root.length + 1));
      } else if (entry.isSymbolicLink()) {
        try {
          await stat(entryPath);
        } catch (error) {
          if (error?.code !== 'ENOENT') throw error;
          await rm(entryPath, { force: true });
          danglingSymlinks.push(entryPath.slice(root.length + 1));
        }
      } else if (entry.isDirectory()) {
        await visit(entryPath);
      }
    }
  }

  await visit(root);
  return { danglingSymlinks, metadataFiles };
}
