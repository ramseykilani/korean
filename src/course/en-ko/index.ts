/** Everything the app needs to know about this course lives behind this file. */
import type { Item, Scene } from '../../core/types.ts';
import * as first from './scenes/first.ts';
import * as cafe from './scenes/cafe.ts';
import * as everyday from './scenes/everyday.ts';
import * as stories from './scenes/stories.ts';
import { addReview } from './review.ts';
import { letterItems } from './letters.ts';

import { COURSE_ID } from './id.ts';

export const COURSE = { id: COURSE_ID, version: 1, from: 'English', to: 'Korean', locale: 'ko-KR', own: '한국어' } as const;

export const PARTS = [
  { id: 'first', title: 'First words', own: '첫 만남', blurb: 'Meeting someone, and staying in the conversation when it gets away from you.' },
  { id: 'cafe', title: 'Out and about', own: '카페와 가게', blurb: 'Ordering, paying, finding things. Questions come quickly here, so there’s a lot of listening.' },
  { id: 'everyday', title: 'Making plans', own: '우리 약속', blurb: 'What you like, where you’re going, and when you’ll meet.' },
  { id: 'stories', title: 'Telling and thinking', own: '이야기', blurb: 'What happened, what it was like, and what you make of it.' },
] as const;

export const SCENES: Scene[] = [...first.scenes, ...cafe.scenes, ...everyday.scenes, ...stories.scenes];
export const ITEMS: Item[] = [...first.items, ...cafe.items, ...everyday.items, ...stories.items, ...letterItems].map(addReview);
export const sceneById = (id: string) => SCENES.find((s) => s.id === id);
export const itemById = (id: string) => ITEMS.find((i) => i.id === id);

export const CAST: Record<string, { name: string; own: string; role: string }> = {
  jiwoo: { name: 'Jiwoo', own: '지우', role: 'a friend' },
  doyun: { name: 'Doyun', own: '도윤', role: 'a friend' },
  seoyeon: { name: 'Seoyeon', own: '서연', role: 'a friend of Jiwoo’s' },
  minho: { name: 'Minho', own: '민호', role: 'Jiwoo’s older brother' },
  staffA: { name: 'Staff', own: '직원', role: 'behind the counter' },
  staffB: { name: 'Staff', own: '직원', role: 'behind the counter' },
  staffC: { name: 'Staff', own: '직원', role: 'behind the counter' },
  passerA: { name: 'Someone', own: '행인', role: 'a stranger' },
  passerB: { name: 'Someone', own: '행인', role: 'a stranger' },
  you: { name: 'You', own: '나', role: '' },
};
