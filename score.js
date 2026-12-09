import { todayISO, isSundayDate } from './date.js';

export function computeSmartScore(lead) {
  let score = 20;
  const resp = (lead.response || '').toLowerCase();
  if (resp.includes('converted')) score += 30;
  else if (resp.includes('interested') || resp.includes('sunday')) score += 22;
  else if (resp.includes('call later')) score += 12;
  else if (resp.includes('busy') || resp.includes('no answer')) score += 5;
  else if (resp.includes('not interested')) score -= 15;

  if (lead.priority === 'Hot') score += 15;
  else if (lead.priority === 'Warm') score += 8;

  const calls = Number(lead.callCount || 0);
  score += Math.min(calls * 2, 10);

  const deal = Number(lead.dealValue || 0);
  if (deal >= 50000) score += 12;
  else if (deal >= 10000) score += 7;
  else if (deal > 0) score += 4;

  const today = todayISO();
  if (lead.callDate === today) score += 6;
  if (lead.nextDate === today) score += 8;
  if (isSundayDate(lead.nextDate) || resp.includes('sunday')) score += 7;
  if (lead.isFavorite) score += 5;

  return Math.max(0, Math.min(100, Math.round(score)));
}
