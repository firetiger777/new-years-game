/** `tip` says how to write the answer, so everyone's look alike and style doesn't give anyone away. Examples follow it exactly. */
export interface Prompt { id: string; text: string; tip: string; examples: string[] }

const TITLE = 'Just the title, capitalized. No period.';
const WORDS = 'A few words. Capitalize the first one, no period.';
const ONE_WORD = 'One word, capitalized. No period.';
const SENTENCE = 'One full sentence, with a period at the end.';
const SENTENCES = 'One or two full sentences, with periods.';

/** Round 1 questions. A game uses the first eight; reorder to change the set. */
export const PROMPTS: Prompt[] = [
  { id: 'movie', text: 'What was your favourite movie of 2026?', tip: TITLE, examples: ['The Odyssey', 'Toy Story 5'] },
  { id: 'song', text: 'What song did you play the most in 2026?', tip: TITLE, examples: ['Man I Need', 'The Fate of Ophelia'] },
  { id: 'spend', text: 'Besides rent and bills, what did you spend the most money on in 2026?', tip: WORDS, examples: ['A trip to Japan', 'Knicks tickets'] },
  { id: 'ate', text: 'What was the best thing you ate in 2026?', tip: SENTENCE, examples: ['I had soup dumplings in Flushing.', 'My mom made her lasagna.'] },
  { id: 'show', text: 'What was your favourite TV show of 2026?', tip: TITLE, examples: ['The Pitt', "Widow's Bay"] },
  { id: 'event', text: 'What was the best concert, game or live event you went to in 2026?', tip: WORDS, examples: ['A Knicks playoff game', "A friend's wedding"] },
  { id: 'hobby', text: 'What hobby or obsession did you pick up in 2026?', tip: ONE_WORD, examples: ['Pottery', 'Mahjong'] },
  { id: 'first', text: 'What did you do for the first time in 2026?', tip: SENTENCES, examples: ['I ran a 10K. My knees still hurt.', 'I cooked a whole turkey.'] },
  { id: 'day', text: 'What was your best day of 2026?', tip: SENTENCES, examples: ['The Knicks won. I hugged strangers.', "It was my sister's wedding."] },
  { id: 'place', text: 'What was the best place you went in 2026?', tip: 'Just the name of the place, capitalized. No period.', examples: ['Lisbon', 'Rockaway Beach'] },
  { id: 'trend', text: 'What 2026 trend did you love?', tip: WORDS, examples: ['Mango sago', 'Biscoff cheesecake'] },
  { id: 'slang', text: 'What slang did you say the most in 2026?', tip: WORDS, examples: ['Clock it', 'Six seven'] },
  { id: 'overrated', text: 'What food does everyone love that you think is overrated?', tip: WORDS, examples: ['Truffle fries', 'Smash burgers'] },
  { id: 'online', text: 'What was the last thing you bought online?', tip: WORDS, examples: ['Cat litter', 'Running shoes'] },
  { id: 'order', text: "What's your go-to drink order?", tip: WORDS, examples: ['Iced oat latte', 'Spicy margarita'] },
  { id: 'emoji', text: "What's your most-used emoji?", tip: 'One emoji and nothing else.', examples: ['😭', '🫶'] },
];
