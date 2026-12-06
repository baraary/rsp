import esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const distAssetsDir = path.join(distDir, 'assets');
const publicDir = path.join(rootDir, 'public');

if (!fs.existsSync(distAssetsDir)) {
  throw new Error('dist/assets not found. Run `vite build` before building the offline HTML.');
}

const cssFiles = fs
  .readdirSync(distAssetsDir)
  .filter((name) => name.endsWith('.css'))
  .sort();

if (cssFiles.length === 0) {
  throw new Error('No compiled CSS bundle found in dist/assets.');
}

const cssContent = cssFiles
  .map((name) => fs.readFileSync(path.join(distAssetsDir, name), 'utf-8'))
  .join('\n')
  .replace(/<\/style/gi, '<\\/style');

const offlineBundlePlugin = {
  name: 'offline-bundle',
  setup(build) {
    build.onResolve({filter: /^virtual:pwa-register$/}, () => ({
      path: path.join(rootDir, 'scripts', 'pwa-stub.ts'),
    }));
    build.onResolve({filter: /\.css$/}, (args) => ({
      path: args.path,
      namespace: 'ignore-css',
    }));
    build.onLoad({filter: /.*/, namespace: 'ignore-css'}, () => ({
      contents: '',
      loader: 'js',
    }));
  },
};

const jsResult = await esbuild.build({
  entryPoints: [path.join(rootDir, 'src', 'main.tsx')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  write: false,
  plugins: [offlineBundlePlugin],
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  loader: {
    '.png': 'dataurl',
    '.svg': 'dataurl',
  },
});

const jsContent = jsResult.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const iconSvgPath = path.join(publicDir, 'icon.svg');
const iconDataUrl = fs.existsSync(iconSvgPath)
  ? `data:image/svg+xml;base64,${fs.readFileSync(iconSvgPath).toString('base64')}`
  : '';

const html = `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>سامانه برنامه‌ریزی بخش رادیولوژی و سونوگرافی (نسخه آفلاین)</title>
    <meta
      name="description"
      content="نسخه تک‌فایل کاملاً آفلاین سامانه برنامه‌ریزی پرسنل و پزشکان آنکال بخش رادیولوژی و سونوگرافی بیمارستان شفا"
    />
    ${iconDataUrl ? `<link rel="icon" type="image/svg+xml" href="${iconDataUrl}" />` : ''}
    <style>
${cssContent}
    </style>
  </head>
  <body class="bg-slate-50 text-slate-900 antialiased selection:bg-teal-100 selection:text-teal-900">
    <div id="root"></div>
    <script>
${jsContent}
    </script>
  </body>
</html>
`;

fs.writeFileSync(path.join(publicDir, 'radiology-offline.html'), html, 'utf-8');
fs.writeFileSync(path.join(distDir, 'radiology-offline.html'), html, 'utf-8');

const sizeKb = Math.round(Buffer.byteLength(html, 'utf-8') / 1024);
console.log(`Built standalone offline HTML (${sizeKb} KB) -> public/radiology-offline.html & dist/radiology-offline.html`);
