import type { Dirent as NodeDirent } from 'node:fs';

const { Dirent } = require('node:fs') as typeof import('node:fs');

if (!Object.getOwnPropertyDescriptor(Dirent.prototype, 'path')) {
  Object.defineProperty(Dirent.prototype, 'path', {
    configurable: true,
    get(this: NodeDirent) {
      return this.parentPath;
    },
  });
}
