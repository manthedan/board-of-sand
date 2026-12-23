// The baked sculptures as modules that any page may load. node tools/pack.mjs : tools/baked/models-?.bin -> site/js/stage/baked-?.js
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; const here = path.dirname(fileURLToPath(import.meta.url));
for (const x of 'abc') {
  const t = fs.readFileSync(`${here}/baked/models-${x}.bin`).toString('base64').match(/.{1,1000}/g).join('\n');
  fs.writeFileSync(`${here}/../site/js/stage/baked-${x}.js`, `// Baked sculptures for models-${x}.js, written by tools/pack.mjs. Do not edit.\nexport default Uint8Array.from(atob(\`${t}\`), c => c.charCodeAt(0)).buffer;\n`);
}
