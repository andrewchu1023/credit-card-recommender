import data from "@/data/cards.json";
import type { Card } from "./types";

export const CARDS = data.cards as unknown as Card[];
export const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));
export const LAST_CHECKED = data.meta.lastChecked;
