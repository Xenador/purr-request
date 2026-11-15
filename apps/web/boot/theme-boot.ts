import { createHash } from 'node:crypto';
import { SLOT_START_HOURS } from '../../../packages/shared/src/constants/timeSlots.ts';
import { THEME_IDS } from '../../../packages/shared/src/constants/themes.ts';

/**
 * The inline theme-boot script (architecture.md §6.3). It runs before first paint
 * and sets data-theme / data-slot / data-authed on <html> so there is never a
 * flash of the wrong theme. Slot hours come from the shared constants file, so
 * moving a boundary there also moves it here.
 */
export function themeBootScript(): string {
  const starts = Object.entries(SLOT_START_HOURS).sort((a, b) => a[1] - b[1]);
  return [
    '(function(){var d=document.documentElement;',
    'try{var t=localStorage.getItem("purr.theme");',
    `d.dataset.theme=${JSON.stringify(THEME_IDS)}.indexOf(t)>-1?t:"void";`,
    'if(localStorage.getItem("purr.authed"))d.dataset.authed="1";',
    '}catch(e){d.dataset.theme="void";}',
    `var s=${JSON.stringify(starts)},h=new Date().getHours(),c=s[s.length-1][0];`,
    'for(var i=0;i<s.length;i++)if(h>=s[i][1])c=s[i][0];',
    'd.dataset.slot=c;})();',
  ].join('');
}

export function sha256Base64(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('base64');
}
