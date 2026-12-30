export interface Prompt { id: string; text: string; placeholder: string }

/** Round 1 questions. The first eight are the ones a game uses; reorder to change the set. */
export const PROMPTS: Prompt[] = [
  { id: 'movie', text: 'What was your favourite movie of 2026?', placeholder: 'In theaters or at home' },
  { id: 'song', text: 'What song did you play the most in 2026?', placeholder: 'Your music app can tell you' },
  { id: 'spend', text: 'Besides rent and bills, what did you spend the most money on in 2026?', placeholder: 'e.g. a trip, a couch, concert tickets' },
  { id: 'ate', text: 'What was the best thing you ate in 2026?', placeholder: 'The dish, and where you had it' },
  { id: 'place', text: 'What was the best place you went in 2026?', placeholder: 'A trip, a bar, a park, anywhere' },
  { id: 'trend', text: 'What 2026 trend did you love?', placeholder: 'Food, fashion, TikTok, anything' },
  { id: 'slang', text: 'What slang did you say the most in 2026?', placeholder: 'One word or phrase' },
  { id: 'overrated', text: 'What food does everyone love that you think is overrated?', placeholder: 'Your hill to die on' },
];
