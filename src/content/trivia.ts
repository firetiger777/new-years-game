import { PACK } from './trivia.pack.ts';

export interface Question { q: string; options: string[]; answer: number }
export interface Category { id: string; name: string; questions: Question[] }

const unpack = (s: string): Category[] =>
  JSON.parse(new TextDecoder().decode(Uint8Array.from(atob([...s].reverse().join('')), (x) => x.charCodeAt(0))));

/** The questions in play, kept scrambled in trivia.pack.ts so nobody spoils the game by accident. Currently the samples. */
export const CATEGORIES: Category[] = unpack(PACK);

export const category = (id: string) => CATEGORIES.find((x) => x.id === id);
