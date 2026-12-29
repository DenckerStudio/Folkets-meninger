declare module 'unbzip2-stream' {
  import type { Transform } from 'node:stream';
  function unbzip2Stream(): Transform;
  export = unbzip2Stream;
}

declare module 'tar-stream' {
  import type { Readable, Writable } from 'node:stream';
  export type Headers = {
    name: string;
    type: string;
  };
  export function extract(): Writable & {
    on(event: 'entry', handler: (header: Headers, stream: Readable, next: () => void) => void): void;
    on(event: 'finish', handler: () => void): void;
    on(event: 'error', handler: (error: Error) => void): void;
  };
}