import { types } from 'node:util';
import { createCompiler } from './core.js';
export const compileProjection = createCompiler(types.isProxy);
