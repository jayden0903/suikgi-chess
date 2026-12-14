// probe.ts를 노드용 단일 파일로 번들
import { build } from 'rolldown';
import { fileURLToPath } from 'node:url';
await build({
  input: fileURLToPath(new URL('./probe.ts', import.meta.url)),
  platform: 'node',
  logLevel: 'warn',
  output: { file: process.argv[2] ?? 'probe.mjs', format: 'esm' },
});
