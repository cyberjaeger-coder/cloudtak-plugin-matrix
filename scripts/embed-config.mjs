// Usage: PLUGIN_CONFIG=/path/to/your-config.json npm run build
// Without PLUGIN_CONFIG the generic build is produced (no built-in configuration).
//
// PLUGIN_EXTENSION=/path/to/file.ts additionally builds in a site's own ways of
// telling a person about new messages (see lib/notify.ts, AnnouncerFactory).
// The file stays where it is; only a reference to it is written.
import fs from 'node:fs';
import path from 'node:path';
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

const EXTENSION_HEADER = [
    '// Written by scripts/embed-config.mjs. Empty in the published, generic build.',
    '// A site build may name a file of its own (PLUGIN_EXTENSION=/path/to/file.ts) that',
    '// exports further ways of telling a person about new messages; see docs/configuration.md.'
].join('\n');

const extension = process.env.PLUGIN_EXTENSION;
let body = "import type { AnnouncerFactory } from './notify.ts';\n\nexport const announcers: AnnouncerFactory[] = [];\n";

if (extension) {
    if (!fs.existsSync(extension)) {
        console.error(`${extension} does not exist`);
        process.exit(1);
    }
    body = `export { announcers } from ${JSON.stringify(path.resolve(extension))};\n`;
    console.error(`Building in the extension ${extension}`);
}

fs.writeFileSync(new URL('../lib/extension.ts', import.meta.url), `${EXTENSION_HEADER}\n${body}`);
