import { describe, expect, it } from 'vitest';
import { uriHasNoDbName } from '../src/db/connect.js';

describe('uriHasNoDbName (default db "purr")', () => {
  it.each([
    ['mongodb+srv://u:p@cluster0.x.mongodb.net/?retryWrites=true&w=majority', true],
    ['mongodb+srv://u:p@cluster0.x.mongodb.net/', true],
    ['mongodb+srv://u:p@cluster0.x.mongodb.net', true],
    ['mongodb://localhost:27017', true],
    ['mongodb+srv://u:p@cluster0.x.mongodb.net/purr?retryWrites=true', false],
    ['mongodb://h1:27017,h2:27017/purr?replicaSet=rs0', false],
    ['mongodb://127.0.0.1:27018/purr', false],
  ])('%s → %s', (uri, expected) => {
    expect(uriHasNoDbName(uri)).toBe(expected);
  });
});
