// run.ts를 노드용 단일 파일로 번들(rolldown: Vite에 포함)
import { build } from 'rolldown';
import { fileURLToPath } from 'node:url';
await build({
  input: fileURLToPath(new URL('./run.ts', import.meta.url)),
  platform: 'node',
  external: ['stockfish'],
  logLevel: 'warn',
  output: { file: process.argv[2] ?? 'calib.mjs', format: 'esm' },
});
