import type { ShopItem } from '../contracts';

/** Shop catalogue. Coins are earned from score (1 coin per 10 points) at the end of each run. */
export const SHOP_ITEMS: ShopItem[] = [
  { id: 'snorkel', name: 'Raised air intake', emoji: '🤿', category: 'upgrade', price: 300, maxOwned: 1, description: 'Water damages the car 35% less.' },
  { id: 'tyres', name: 'All-terrain tyres', emoji: '🛞', category: 'upgrade', price: 250, maxOwned: 1, description: '15% higher top speed.' },
  { id: 'chassis', name: 'Reinforced chassis', emoji: '🛡️', category: 'upgrade', price: 400, maxOwned: 1, description: '+30 max health.' },
  { id: 'repair', name: 'Repair kit', emoji: '🧰', category: 'consumable', price: 80, maxOwned: 5, description: 'Press R while driving: +40 health.' },
  { id: 'skin-classic', name: 'Classic red', emoji: '🚗', category: 'skin', price: 0, maxOwned: 1, color: '#d63c3c', description: 'The family car.' },
  { id: 'skin-rescue', name: 'Rescue orange', emoji: '🧡', category: 'skin', price: 150, maxOwned: 1, color: '#ff7a1a', description: 'Hard to miss in the rain.' },
  { id: 'skin-police', name: 'Patrol blue', emoji: '🚓', category: 'skin', price: 200, maxOwned: 1, color: '#2f6fff', description: 'Serve and protect.' },
  { id: 'skin-taxi', name: 'Taxi yellow', emoji: '🚕', category: 'skin', price: 200, maxOwned: 1, color: '#ffd23f', description: 'Your neighbour hails a ride.' },
  { id: 'skin-ambulance', name: 'Ambulance white', emoji: '🚑', category: 'skin', price: 250, maxOwned: 1, color: '#f2f4f7', description: 'Every rescue counts.' },
  { id: 'skin-gold', name: 'Gold flood legend', emoji: '🏆', category: 'skin', price: 1000, maxOwned: 1, color: '#d4a62a', description: 'For the true lifesaver.' },
];

export const DEFAULT_SKIN = 'skin-classic';
