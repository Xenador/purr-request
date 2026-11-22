import type { Bootstrap } from '@purr/shared';
import { unauthenticated } from '../errors.js';
import { listRecentFocus } from './focus.service.js';
import { listTasks } from './tasks.service.js';
import { getPartner, getUserById, toMe, toPartner } from './users.service.js';

/** Everything the app needs in one payload (architecture.md §5.3). Reads run in parallel. */
export async function buildBootstrap(userId: string): Promise<Bootstrap> {
  const [me, partner] = await Promise.all([getUserById(userId), getPartner(userId)]);
  if (!me) throw unauthenticated();
  const partnerId = String(partner._id);
  const [mine, theirs, myFocus, theirFocus] = await Promise.all([
    listTasks(userId),
    listTasks(partnerId),
    listRecentFocus(userId),
    listRecentFocus(partnerId),
  ]);
  return {
    me: toMe(me),
    partner: toPartner(partner),
    tasks: { mine, partner: theirs },
    focus: { mine: myFocus, partner: theirFocus },
    serverTime: new Date().toISOString(),
  };
}
