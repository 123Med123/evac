// FEMA Ready.gov Build a Kit: https://www.ready.gov/kit
// Printable checklist: https://www.ready.gov/sites/default/files/2024-05/ready_supply-kit-checklist.pdf
// American Red Cross: https://www.redcross.org/get-help/how-to-prepare-for-emergencies/survival-kit-supplies.html
// Times are gameplay values for loosely stored supplies, not evacuation advice.
import type { BagItem } from '../contracts';

export const BAG_ITEMS: BagItem[] = [
  { id: 'water', label: 'Drinking water', emoji: '💧', seconds: 8, essential: true, why: 'Bring clean water in case the public supply is disrupted.' },
  { id: 'food', label: 'Shelf-stable food', emoji: '🥫', seconds: 12, essential: true, why: 'Ready-to-eat food works even when the power goes out.' },
  { id: 'flashlight', label: 'Flashlight', emoji: '🔦', seconds: 6, essential: true, why: 'Keep a light handy if the power goes out.' },
  { id: 'first-aid', label: 'First-aid kit', emoji: '🩹', seconds: 10, essential: true, why: 'A basic kit helps you treat cuts and scrapes.' },
  { id: 'medications', label: 'Medications', emoji: '💊', seconds: 9, essential: true, why: 'Keep your regular medication with you in case you cannot return home.' },
  { id: 'charger', label: 'Phone power bank', emoji: '🔋', seconds: 7, essential: true, why: 'A charged power bank keeps your phone available for alerts and calls.' },
  { id: 'documents', label: 'Waterproof document pouch', emoji: '📁', seconds: 13, essential: true, why: 'Keep copies of ID and key records dry and together.' },
  { id: 'cash', label: 'Cash', emoji: '💵', seconds: 5, essential: true, why: 'Cash comes in handy if card terminals are down.' },
  { id: 'whistle', label: 'Whistle', emoji: '📣', seconds: 5, essential: true, why: 'A whistle lets you signal for help if people cannot see you.' },
  { id: 'clothes', label: 'Change of clothes', emoji: '👕', seconds: 14, essential: true, why: 'A dry change of clothes helps you stay warm.' },
  { id: 'pets', label: 'Pet supplies (if needed)', emoji: '🐾', seconds: 16, essential: true, why: 'Bring food, a lead or carrier, and identification for your pet.' },
  { id: 'console', label: 'Games console', emoji: '🎮', seconds: 32, essential: false, why: 'Collecting the console and its cables takes time you could spend leaving.' },
  { id: 'albums', label: 'Photo albums', emoji: '📷', seconds: 35, essential: false, why: 'Sorting albums slows you down while the water is rising.' },
  { id: 'laptop', label: 'Laptop and accessories', emoji: '💻', seconds: 27, essential: false, why: 'Gathering a laptop and its accessories delays your departure.' },
  { id: 'unplug', label: 'Unplug electronics', emoji: '🔌', seconds: 40, essential: false, why: 'Going room to room costs time, and electrical equipment can be dangerous around floodwater.' },
];
