export type SaveResult =
  | { ok: true; revision: number }
  | { ok: false; code: 'invalid' | 'conflict' | 'not_found' | 'unauthenticated' | 'failed'; message: string };

/** Where the editor writes the design: the signed-in user's database draft, or this browser. */
export type SaveTarget = 'cloud' | 'local';
