import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

test('Memories and default config integrity', async () => {
  const memoriesFile = fs.readFileSync(path.resolve('src/data/memories.ts'), 'utf8');
  assert.ok(memoriesFile.includes("image: 'images/tole.webp'"), 'Memories should use public webp asset');
  assert.ok(!memoriesFile.includes('data:image/jpeg;base64'), 'Memories should not include heavy base64 strings');
  assert.ok(memoriesFile.includes('DEFAULT_CONFIG'), 'DEFAULT_CONFIG must be exported');
});

test('Performance CSS rules applied', async () => {
  const css = fs.readFileSync(path.resolve('src/styles/polaroid.css'), 'utf8');
  assert.ok(css.includes('touch-action: manipulation;'), 'Touch-action manipulation must be applied');
  assert.ok(css.includes('will-change: transform'), 'will-change transform should be applied to animated elements');
  assert.ok(css.includes('translateZ(0)'), 'GPU layer promotion should be applied');
  assert.ok(!css.includes('blur(4px)'), 'Heavy dynamic blur transition on image should be eliminated');
  assert.ok(css.includes('.shutter-btn') && css.includes('font-size: inherit;'), 'Shutter button must inherit font-size to scale proportionally with camera and prevent zoom distortion');
});

test('Production build outputs exist and are optimized', async () => {
  assert.ok(fs.existsSync(path.resolve('dist/index.html')), 'dist/index.html should exist');
  const files = fs.readdirSync(path.resolve('dist/assets'));
  const jsFile = files.find(f => f.endsWith('.js'));
  const cssFile = files.find(f => f.endsWith('.css'));
  assert.ok(jsFile, 'Production JS bundle should exist');
  assert.ok(cssFile, 'Production CSS bundle should exist');

  const jsSize = fs.statSync(path.resolve('dist/assets', jsFile)).size;
  // Previously bundle was >500kB with base64, now should be <300kB
  assert.ok(jsSize < 300 * 1024, `JS bundle (${jsSize} bytes) should be under 300kB`);
});

test('EjectBay does not expose phantom tab stop or dead button role', async () => {
  const ejectBayFile = fs.readFileSync(path.resolve('src/components/EjectBay.tsx'), 'utf8');
  assert.ok(!ejectBayFile.includes('tabIndex={0}'), 'EjectBay must not keep tabIndex={0} on hidden card');
  assert.ok(!ejectBayFile.includes('role="button"'), 'EjectBay must not expose non-interactive card as button');
  assert.ok(ejectBayFile.includes('aria-hidden={!isEjecting}'), 'EjectBay must hide collapsed bay from assistive tech');
});

test('ModalBackdrop, semantic buttons, overscroll containment, and form attributes', async () => {
  const modalPath = path.resolve('src/components/ModalBackdrop.tsx');
  assert.ok(fs.existsSync(modalPath), 'ModalBackdrop.tsx must exist');
  const modalFile = fs.readFileSync(modalPath, 'utf8');
  assert.ok(modalFile.includes('Escape'), 'ModalBackdrop must handle Escape key');

  const css = fs.readFileSync(path.resolve('src/styles/polaroid.css'), 'utf8');
  assert.ok(css.includes('overscroll-behavior: contain;'), 'Modals must contain overscroll');

  const printsGrid = fs.readFileSync(path.resolve('src/components/PrintsGrid.tsx'), 'utf8');
  assert.ok(printsGrid.includes('<button') && printsGrid.includes('type="button"'), 'PrintsGrid cards must use semantic button');
  assert.ok(!printsGrid.includes('role="button"'), 'PrintsGrid must not use div role=button');

  const editorModal = fs.readFileSync(path.resolve('src/components/EditorModal.tsx'), 'utf8');
  assert.ok(editorModal.includes('name="recipient"') && editorModal.includes('autoComplete="off"'), 'EditorModal inputs must declare name and autoComplete="off"');
});

test('CSS accessibility, reduced-motion, and compositor-only photo developing', async () => {
  const css = fs.readFileSync(path.resolve('src/styles/polaroid.css'), 'utf8');
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'), 'CSS must honor prefers-reduced-motion');
  assert.ok(css.includes('.shutter-btn:focus-visible'), 'Shutter button must have focus-visible ring');
  assert.ok(css.includes('.ejecting-photo-frame::after'), 'Ejecting photo frame must use compositor opacity overlay');
  assert.ok(!css.includes('will-change: filter'), 'Heavy filter animation should be replaced by opacity overlay');
});

test('HTML metadata, production bundle pruning, and template asset cleanup', async () => {
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  assert.ok(html.includes('<html lang="id">'), 'HTML lang must be Indonesian (id)');
  assert.ok(html.includes('name="theme-color"'), 'HTML must define theme-color meta');

  const files = fs.readdirSync(path.resolve('dist/assets'));
  const jsFile = files.find(f => f.endsWith('.js'));
  const jsBundle = fs.readFileSync(path.resolve('dist/assets', jsFile), 'utf8');
  assert.ok(!jsBundle.includes('Kustomisasi Demo'), 'Dev EditorModal must not be bundled in production');
  assert.ok(!jsBundle.includes('MADE WITH GIFTKUY'), 'Dev BrandFooter must not be bundled in production');

  const unused = [
    'src/App.css',
    'src/assets/hero.png',
    'src/assets/react.svg',
    'src/assets/vite.svg',
    'public/icons.svg',
  ];
  for (const rel of unused) {
    assert.ok(!fs.existsSync(path.resolve(rel)), `Unused template file ${rel} should be removed`);
  }
});

test('Review fixes: overflow-wrap anywhere, reduced-motion flash/recoil, multi-shot develop, and readable flip card', async () => {
  const css = fs.readFileSync(path.resolve('src/styles/polaroid.css'), 'utf8');
  assert.ok(css.includes('overflow-wrap: anywhere;'), 'User-entered text containers must use overflow-wrap: anywhere');
  assert.match(
    css,
    /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*\.flash-overlay\s*\{\s*display:\s*none;/,
    'Reduced-motion must disable flash strobe'
  );
  assert.ok(css.includes('.polaroid-camera.recoil'), 'Reduced-motion must reset camera recoil transform');
  assert.ok(
    css.includes('.ejecting-photo-frame.developed::after') &&
      css.match(/\.ejecting-photo-frame\.developed::after\s*\{[^}]*transition:\s*opacity/s),
    'Opacity transition must live on .developed::after so shots #2-#4 start dark immediately'
  );

  const polaroidModal = fs.readFileSync(path.resolve('src/components/PolaroidModal.tsx'), 'utf8');
  assert.ok(!polaroidModal.includes('aria-label="Balik foto polaroid"'), 'flip-scene button must not mask caption/backNote from screen readers');
});

test('Self-hosted fonts are preloaded locally without Google Fonts CDN', async () => {
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  const css = fs.readFileSync(path.resolve('src/styles/polaroid.css'), 'utf8');
  assert.ok(!html.includes('fonts.googleapis.com'), 'index.html should not depend on external Google Fonts CDN');

  for (const fontFile of ['caveat-latin.woff2', 'inter-latin.woff2', 'jetbrains-mono-latin.woff2']) {
    assert.ok(fs.existsSync(path.resolve('public/fonts', fontFile)), `public/fonts/${fontFile} must exist`);
    assert.ok(fs.existsSync(path.resolve('dist/fonts', fontFile)), `dist/fonts/${fontFile} must be built`);
    assert.ok(
      html.includes(`rel="preload"`) && html.includes(`/fonts/${fontFile}`),
      `index.html must preload /fonts/${fontFile}`
    );
    assert.ok(css.includes(`/fonts/${fontFile}`), `polaroid.css must reference /fonts/${fontFile}`);
  }
});

test('Memory photos preload silently in background and prioritize active eject', async () => {
  const appFile = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appFile.includes('preloadMemoryImage'), 'App.tsx must define silent memory image preloader');
  assert.ok(appFile.includes('img.decode'), 'Preloader must decode images in background');
  assert.ok(appFile.includes('requestIdleCallback'), 'Preloader must yield to initial render via requestIdleCallback');
  assert.ok(appFile.includes('MEMORIES[shotIndex + 1]'), 'Shutter handler must ensure next shot preloads while ejecting');

  const ejectBayFile = fs.readFileSync(path.resolve('src/components/EjectBay.tsx'), 'utf8');
  assert.ok(ejectBayFile.includes('fetchPriority="high"'), 'Active ejecting photo must use fetchPriority="high"');
});
