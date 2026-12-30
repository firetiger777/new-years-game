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
    { q: 'Where did Taylor Swift and Travis Kelce hold their July wedding?', options: ['Arrowhead Stadium', 'Her Rhode Island mansion', 'Lake Como', 'Madison Square Garden'], answer: 3 },
    { q: 'What was Merriam-Webster\'s 2026 word of the year?', options: ['Maxxing', 'Trillionaire', 'Agency', 'Knickerbocker'], answer: 2 },
    { q: 'Punch, the baby macaque who went viral, was inseparable from what?', options: ['A stuffed animal', 'A rubber duck', 'A zookeeper\'s boot', 'A house cat'], answer: 0 },
  ] },
  { id: 'entertainment', name: 'Entertainment', questions: [
    { q: 'Which movie won Best Picture at the 2026 Oscars?', options: ['Sinners', 'Hamnet', 'Marty Supreme', 'One Battle After Another'], answer: 3 },
    { q: 'What was the highest-grossing movie released in 2026, as of late December?', options: ['The Odyssey', 'Spider-Man: Brand New Day', 'Toy Story 5', 'Avengers: Doomsday'], answer: 1 },
    { q: 'How many Oscar nominations did Sinners get, the most ever for one movie?', options: ['12', '14', '16', '18'], answer: 2 },
  ] },
  { id: 'science-money', name: 'Science & Money', questions: [
    { q: 'Artemis II flew farther from Earth than any crew before it. Whose record did it break?', options: ['Apollo 13', 'Apollo 11', 'Apollo 8', 'Apollo 17'], answer: 0 },
    { q: 'SpaceX\'s June stock market debut beat the record for the largest IPO. Which company held it?', options: ['Alibaba', 'Saudi Aramco', 'Facebook', 'Visa'], answer: 1 },
    { q: 'Artemis II\'s Jeremy Hansen was the first person from which country to fly around the Moon?', options: ['Australia', 'The UK', 'Germany', 'Canada'], answer: 3 },
  ] },
];

export const category = (id: string) => CATEGORIES.find((x) => x.id === id);
