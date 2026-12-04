import { build } from 'esbuild';
import { writeFile } from 'node:fs/promises';

const result = await build({
  entryPoints: ['node_modules/three/build/three.module.js'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  write: false
});

const output = result.outputFiles[0];
if (!output) throw new Error('esbuild no produjo el bundle de Three.js.');
await writeFile('vendor/three.module.js', output.contents);
console.log('Bundle local de Three.js actualizado.');
