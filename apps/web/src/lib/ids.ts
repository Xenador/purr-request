import { v7 as uuidv7 } from 'uuid';

/** Client-generated, time-sortable task ids (D-002). */
export const newId = (): string => uuidv7();
