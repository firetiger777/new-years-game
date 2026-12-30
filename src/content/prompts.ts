export interface Prompt { id: string; text: string; placeholder: string }

/** Round 1 questions. The first eight are the ones a game uses; reorder to change the set. */
export const PROMPTS: Prompt[] = [
  { id: 'money', text: 'What did you waste the most money on in 2026?', placeholder: 'e.g. a gym I went to twice' },
  { id: 'unhinged', text: "What's the most unhinged thing you did in 2026?", placeholder: 'Be honest' },
  { id: 'wrong', text: 'What were you completely wrong about in 2026?', placeholder: 'e.g. bangs' },
  { id: 'song', text: 'What song did you play an embarrassing amount in 2026?', placeholder: 'Song or artist' },
  { id: 'slang', text: 'What 2026 slang should be banned in 2027?', placeholder: 'One word or phrase' },
  { id: 'title', text: 'If your 2026 were a movie, what would the title be?', placeholder: 'Movie title' },
  { id: 'trend', text: 'What 2026 trend did you secretly love?', placeholder: "We won't tell. We will." },
  { id: 'predict', text: "What's your boldest prediction for 2027?", placeholder: 'Go big' },
];
