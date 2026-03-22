import rawEncounterEvents from '../../output/is3_noncombat_events_v27_compact.min.json';

import { parseEncounterDataset } from '../lib/encounters';

export const encounterCatalog = parseEncounterDataset(rawEncounterEvents);
