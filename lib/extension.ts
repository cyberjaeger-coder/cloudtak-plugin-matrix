// Written by scripts/embed-config.mjs. Empty in the published, generic build.
// A site build may name a file of its own (PLUGIN_EXTENSION=/path/to/file.ts) that
// exports further ways of telling a person about new messages; see docs/configuration.md.
import type { AnnouncerFactory } from './notify.ts';

export const announcers: AnnouncerFactory[] = [];
