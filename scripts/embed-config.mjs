// Usage: PLUGIN_CONFIG=/path/to/your-config.json npm run build
// Without PLUGIN_CONFIG the generic build is produced (no built-in configuration).
import fs from 'node:fs';
import process from 'node:process';
import { parseConfig, serializeConfig } from '../lib/config.ts';

const HEADER = [
    '// Written by scripts/embed-config.mjs. `null` in the published, generic build.',
    '// A site build (PLUGIN_CONFIG=configs/<site>.json npm run build) puts a',
    '// validated configuration here so the plugin works without any setup.'
].join('\n');

const file = process.env.PLUGIN_CONFIG;
let value = 'null';

if (file) {
    const result = parseConfig(fs.readFileSync(file, 'utf8'));
    if (!result.ok) {
        console.error(`${file} is not a valid configuration:`, JSON.stringify(result.errors));
        process.exit(1);
    }
    value = serializeConfig(result.config).trim();
    console.error(`Embedding ${file} (${result.config.name}, ${new URL(result.config.chatUrl).host})`);
}

fs.writeFileSync(new URL('../lib/embedded.ts', import.meta.url), `${HEADER}\nexport const EMBEDDED: unknown = ${value};\n`);
