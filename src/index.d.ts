export type ScalarType = 'string' | 'number' | 'boolean' | 'null';
export interface FieldRule {path: readonly string[]; type: ScalarType}
export function compileProjection(fields: Readonly<Record<string, FieldRule>>): (input: unknown) => Record<string, string | number | boolean | null>;
