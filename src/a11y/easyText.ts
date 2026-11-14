import type { Arrow } from '../game/assist';

/** Plain-language wording for Easy mode: short sentences, no jargon, no abbreviations. */

export const EASY_TEXT = {
  modeEasyTitle: 'Easy mode',
  modeEasyBody: 'The car steers itself. You only choose when to go and when to stop. Big buttons, spoken help and no rush.',
  modeStandardTitle: 'Standard mode',
  modeStandardBody: 'The full game. You steer with the arrow keys and race the flood.',
  bagTitle: 'Pack your go-bag',
  bagIntro: 'Tick the things you would take if you had to leave now. There is no timer. Take your time.',
  bagReady: 'I am ready',
  go: 'GO',
  stop: 'STOP',
  pause: 'Pause',
  help: 'Help',
  driveStart: 'Press the green GO button, or the space bar, to start driving. The car steers itself.',
  introTitle: 'Drive to the green shelter',
  waiting: 'Press GO when you are ready.',
  noRoad: 'No safe road right now. Wait here for a moment.',
  pickedUp: 'Your neighbour is on board. Now take them to the shelter.',
  delivered: 'Well done. Everyone is safe.',
  arrived: 'You are at the shelter. You are safe.',
  bump: 'A gentle bump. The car is fine. Keep going.',
  water: 'There is water on the road. The car is slowing down.',
  lowHealth: 'The car is damaged. Take care.',
  safeHere: 'You are safe at the shelter.',
  safeHereSub: 'The road to the next person is under water.',
  safeHereLine: 'You can finish now.',
  safeHereSpoken: 'You are safe at the shelter. You can finish now and see your score.',
  finish: 'Finish',
  finishSub: 'See my score',
} as const;

export const ARROW_TEXT: Record<Arrow, string> = {
  straight: 'Keep going straight',
  left: 'Turn left ahead',
  right: 'Turn right ahead',
  arrive: 'Nearly there',
  stop: 'Stop here',
  none: 'Press GO when you are ready',
};

/** What the person on screen is being asked to do. */
export function goalText(m: { aboard: boolean; neighbour: boolean } | null, shelterName: string): string {
  if (!m) return `Drive to ${shelterName}`;
  if (m.aboard) return `Take them to ${shelterName}`;
  return m.neighbour ? 'Pick up your neighbour' : 'Pick up the person who needs a ride';
}

/** Distance in words people use: metres below 1 km, kilometres above. */
export function distanceText(m: number): string {
  if (m < 20) return 'Almost there';
  if (m < 1000) return `${Math.round(m / 10) * 10} metres to go`;
  return `${(m / 1000).toFixed(1)} kilometres to go`;
}

export const CLOCK = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
