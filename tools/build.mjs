import { cp, mkdir, copyFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
await mkdir('dist/assets', { recursive: true });
await cp('src', 'dist/src', { recursive: true });
await mkdir('dist/Unity/Models',{recursive:true});
for (const path of ['Unity/Models/night.mesh.gz','index.html', 'assets/coupe.js', 'assets/nitro.mp3']) {
  if (!(await stat(path)).isFile()) throw Error('Missing ' + path);
  await copyFile(path, 'dist/' + path);
}
console.log('Static build ready in dist/');
