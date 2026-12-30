export interface Prompt { id: string; text: string; examples: string[] }

/** Round 1 questions. A game uses the first eight; reorder to change the set. */
export const PROMPTS: Prompt[] = [
  { id: 'movie', text: 'What was your favourite movie of 2026?', examples: ['Spider-Man', 'The Odyssey', 'Toy Story 5', 'an old one you finally watched'] },
  { id: 'song', text: 'What song did you play the most in 2026?', examples: ["Choosin' Texas", 'Man I Need', 'The Fate of Ophelia', 'check your Spotify Wrapped'] },
  { id: 'spend', text: 'Besides rent and bills, what did you spend the most money on in 2026?', examples: ['a trip to Japan', 'Knicks tickets', 'a new couch', 'takeout'] },
  { id: 'ate', text: 'What was the best thing you ate in 2026?', examples: ['soup dumplings in Flushing', 'a chopped cheese at 2am', "my mom's lasagna", 'pasta in Rome'] },
  { id: 'show', text: 'What was your favourite TV show of 2026?', examples: ['The Pitt', "Widow's Bay", 'a reality show', 'an old show you rewatched'] },
  { id: 'event', text: 'What was the best concert, game or live event you went to in 2026?', examples: ['a Knicks playoff game', 'a World Cup match', 'a Broadway show', "a friend's wedding"] },
  { id: 'hobby', text: 'What hobby or obsession did you pick up in 2026?', examples: ['running', 'pottery', 'mahjong', 'baking sourdough', 'GTA VI'] },
  { id: 'first', text: 'What did you do for the first time in 2026?', examples: ['ran a 10K', 'went skiing', 'flew alone', 'cooked a whole turkey'] },
  { id: 'day', text: 'What was your best day of 2026?', examples: ['the night the Knicks won', "my sister's wedding", 'a beach day at Rockaway', 'my first day at a new job'] },
  { id: 'place', text: 'What was the best place you went in 2026?', examples: ['Lisbon', 'a cabin upstate', 'Rockaway Beach', 'a new bar in Bushwick'] },
  { id: 'trend', text: 'What 2026 trend did you love?', examples: ['mango sago', 'Biscoff cheesecake', 'matcha everything', 'a TikTok dance you learned'] },
  { id: 'slang', text: 'What slang did you say the most in 2026?', examples: ['clock it', 'six seven', 'unc', 'maxxing'] },
  { id: 'overrated', text: 'What food does everyone love that you think is overrated?', examples: ['truffle fries', 'oysters', 'matcha', 'smash burgers'] },
  { id: 'online', text: 'What was the last thing you bought online?', examples: ['cat litter', 'running shoes', 'a phone case', 'check your Amazon orders'] },
  { id: 'order', text: "What's your go-to drink order?", examples: ['iced oat latte', 'spicy margarita', 'Diet Coke', 'half-sweet bubble tea'] },
  { id: 'emoji', text: "What's your most-used emoji?", examples: ['😭', '💀', '🫶', 'check your keyboard'] },
];
