/* every arena, by id (the menu's MAP picker cycles through them) */
import { ARENA as REDMESA } from './arena_canyon.js';
import { MORE_ARENAS } from './maps.js';

export const ARENAS = [REDMESA, ...MORE_ARENAS];
export const arenaById = id => ARENAS.find(a => a.id === id) || REDMESA;
