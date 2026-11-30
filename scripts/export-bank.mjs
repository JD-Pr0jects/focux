import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { initializeBank } from '../src/data/bank.mjs';

const path = fileURLToPath(new URL('../database/focux.sqlite', import.meta.url));
if (existsSync(path)) throw new Error('database/focux.sqlite already exists. Move it before exporting.');
initializeBank(path).close();
console.log(path);
