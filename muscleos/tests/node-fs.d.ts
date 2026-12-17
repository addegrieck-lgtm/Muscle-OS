// Déclaration minimale : le projet n'embarque pas @types/node, seul readFileSync est utilisé par les tests.
declare module 'node:fs' {
  export function readFileSync(path: URL | string, encoding: 'utf8'): string;
}
