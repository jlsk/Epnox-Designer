import { copyFile, mkdir, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { publicFiles } from './public-files.mjs';

const output = new URL('./dist/', import.meta.url);
await rm(output, { recursive: true, force: true });
for (const file of publicFiles) {
  const destination = fileURLToPath(new URL(file, output));
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(new URL(file, import.meta.url), destination);
}
