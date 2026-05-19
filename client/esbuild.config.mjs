import { build, context } from 'esbuild';

const config = {
  entryPoints: ['src/index.ts'],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  outdir: '../src/mkdocs_animated_mermaid/assets',
  entryNames: 'animated-mermaid',
  loader: { '.css': 'css' },
  minify: process.env.NODE_ENV === 'production',
  sourcemap: true,
  logLevel: 'info',
};

const watch = process.argv.includes('--watch');
if (watch) {
  const ctx = await context(config);
  await ctx.watch();
  console.log('watching...');
} else {
  await build(config);
}
