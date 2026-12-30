export interface Question { q: string; options: string[]; answer: number }
export interface Category { id: string; name: string; questions: Question[] }

/** Sample set for review. These are replaced by the real ten per category. */
export const CATEGORIES: Category[] = [
  { id: 'politics', name: 'Politics', questions: [
    { q: 'Which Trump policy did the Supreme Court strike down in February 2026?', options: ['The TikTok sale', 'His sweeping "emergency" tariffs', 'The end of the penny', 'The Space Force'], answer: 1 },
    { q: 'Which of these did New Yorkers NOT get in Mayor Mamdani\'s first year?', options: ['A rent freeze for rent-stabilized apartments', 'A Knicks championship', 'Free buses citywide', 'The first free child care seats for 2-year-olds'], answer: 2 },
    { q: 'Which of these states did NOT get a new Democratic trifecta (governor plus both chambers) in the midterms?', options: ['Georgia', 'Pennsylvania', 'Arizona', 'Wisconsin'], answer: 0 },
  ] },
  { id: 'culture', name: 'Cultural Events', questions: [
    { q: 'What was Merriam-Webster\'s 2026 word of the year?', options: ['Maxxing', 'Trillionaire', 'Agency', 'Knickerbocker'], answer: 2 },
    { q: 'Where did Taylor Swift and Travis Kelce hold their July wedding?', options: ['Arrowhead Stadium', 'Her Rhode Island mansion', 'Lake Como', 'Madison Square Garden'], answer: 3 },
    { q: 'Who did the Knicks beat in the Finals for their first title since 1973?', options: ['Spurs', 'Thunder', 'Nuggets', 'Lakers'], answer: 0 },
    { q: 'Who did Spain beat in the World Cup final at MetLife Stadium?', options: ['France', 'Argentina', 'England', 'Brazil'], answer: 1 },
  ] },
  { id: 'entertainment', name: 'Entertainment', questions: [
    { q: 'Movies: which one won Best Picture at the 2026 Oscars?', options: ['Sinners', 'Hamnet', 'Marty Supreme', 'One Battle After Another'], answer: 3 },
    { q: 'TV: which show set the record for most Emmys won by a comedy in one year?', options: ['Hacks', 'Widow\'s Bay', 'Abbott Elementary', 'The Bear'], answer: 1 },
    { q: 'Books: in the hit novel Yesteryear, a tradwife influencer wakes up in which year?', options: ['1692', '1776', '1855', '1929'], answer: 2 },
    { q: 'Video games: about how much did Grand Theft Auto VI make on its first day?', options: ['$380 million', '$1 billion', '$3.8 billion', '$10 billion'], answer: 2 },
    { q: 'Music: which song passed "All I Want for Christmas Is You" for the most weeks at No. 1 on the Hot 100?', options: ['"Choosin\' Texas"', '"Man I Need"', '"The Fate of Ophelia"', '"Old Town Road"'], answer: 0 },
  ] },
  { id: 'science', name: 'Science', questions: [
    { q: 'Artemis II flew farther from Earth than any crew before it. Whose record did it break?', options: ['Apollo 13', 'Apollo 11', 'Apollo 8', 'Apollo 17'], answer: 0 },
    { q: 'SpudCell made headlines in July. What is it?', options: ['A potato-powered battery', 'A lab-grown french fry', 'The first crop grown on the Moon', 'A synthetic cell built from nonliving parts'], answer: 3 },
    { q: 'What did an OpenAI model do in May that stunned mathematicians?', options: ['Found the last digit of pi', 'Disproved a conjecture from 1946', 'Failed a third-grade math test', 'Won the Fields Medal'], answer: 1 },
  ] },
  { id: 'money', name: 'Money', questions: [
    { q: 'SpaceX\'s June stock market debut beat the record for the largest IPO. Which company held it?', options: ['Alibaba', 'Saudi Aramco', 'Facebook', 'Visa'], answer: 1 },
    { q: 'Which company had a deal to buy Warner Bros. until Paramount outbid it?', options: ['Apple', 'Amazon', 'Netflix', 'Comcast'], answer: 2 },
    { q: 'Who replaced Jerome Powell as chair of the Federal Reserve in May?', options: ['Kevin Warsh', 'Kevin Hassett', 'Scott Bessent', 'Janet Yellen'], answer: 0 },
  ] },
];

export const category = (id: string) => CATEGORIES.find((x) => x.id === id);
