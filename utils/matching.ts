/**
 * Mock AI matching: score 0–100 and short reason for volunteer↔opportunity and organizer↔applicant.
 * Replace with API call when backend is ready.
 */

import type { User, Opportunity, Application } from '../types';

export interface MatchResult {
  score: number;
  reasonKey: string;
}

const REASON_KEYS = {
  volunteer: {
    skillsAndLocation: 'match.reason.skillsAndLocation',
    skillsAndCategory: 'match.reason.skillsAndCategory',
    locationAndInterest: 'match.reason.locationAndInterest',
    categoryAndAvailability: 'match.reason.categoryAndAvailability',
    highRelevance: 'match.reason.highRelevance',
    goodFit: 'match.reason.goodFit',
  },
  organizer: {
    skillsMatch: 'match.reasonOrg.skillsMatch',
    experienceInField: 'match.reasonOrg.experienceInField',
    motivationAndSkills: 'match.reasonOrg.motivationAndSkills',
    strongCandidate: 'match.reasonOrg.strongCandidate',
    relevantBackground: 'match.reasonOrg.relevantBackground',
  },
} as const;

function stableHash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

/**
 * Volunteer ↔ Opportunity: score and reason for "how well this opportunity fits the volunteer".
 */
export function getVolunteerOpportunityMatch(
  volunteer: User | null,
  opportunity: Opportunity
): MatchResult {
  if (!volunteer) {
    return { score: 0, reasonKey: 'match.reason.signInToSee' };
  }

  let score = 40;
  const reasons: string[] = [];

  const skills = volunteer.skills ?? [];
  const city = (volunteer.city ?? '').toLowerCase();
  const loc = (opportunity.location ?? '').toLowerCase();
  const cat = (opportunity.category ?? '').toLowerCase();

  const categoryInSkills = skills.some((s) => s.toLowerCase().includes(cat) || cat.includes(s.toLowerCase()));
  if (categoryInSkills) {
    score += 22;
    reasons.push(REASON_KEYS.volunteer.skillsAndCategory);
  }
  const cityMatch = city && (loc.includes(city) || city.includes(loc.split(',')[0]?.trim() ?? ''));
  if (cityMatch) {
    score += 18;
    if (!reasons.length) reasons.push(REASON_KEYS.volunteer.locationAndInterest);
  }
  if (reasons.length >= 2) {
    return { score: Math.min(100, score), reasonKey: REASON_KEYS.volunteer.skillsAndLocation };
  }
  if (reasons.length === 1) {
    return { score: Math.min(100, score), reasonKey: reasons[0] };
  }

  const seed = stableHash(volunteer.id + opportunity.id);
  score += seed % 25;
  return {
    score: Math.min(100, score),
    reasonKey: seed % 2 === 0 ? REASON_KEYS.volunteer.categoryAndAvailability : REASON_KEYS.volunteer.goodFit,
  };
}

/**
 * Organizer view: how relevant is this applicant to the opportunity.
 */
export function getApplicantMatch(
  opportunity: Opportunity,
  application: Application,
  volunteer: User | null
): MatchResult {
  let score = 45;
  const reasons: string[] = [];

  const skills = volunteer?.skills ?? [];
  const cat = (opportunity.category ?? '').toLowerCase();
  const exp = (application.form?.experience ?? '').toLowerCase();
  const motivation = (application.form?.motivation ?? '').toLowerCase();

  const skillsMatch = skills.some((s) => s.toLowerCase().includes(cat) || cat.includes(s.toLowerCase()));
  if (skillsMatch) {
    score += 25;
    reasons.push(REASON_KEYS.organizer.skillsMatch);
  }
  const expMatch = exp.includes(cat) || cat.split(' ').some((w) => w.length > 2 && exp.includes(w));
  if (expMatch) {
    score += 15;
    reasons.push(REASON_KEYS.organizer.experienceInField);
  }
  if (motivation.length > 50) score += 8;

  if (reasons.length >= 2) {
    return { score: Math.min(100, score), reasonKey: REASON_KEYS.organizer.motivationAndSkills };
  }
  if (reasons.length === 1) {
    return { score: Math.min(100, score), reasonKey: reasons[0] };
  }

  const seed = stableHash(application.id + opportunity.id);
  score += seed % 20;
  return {
    score: Math.min(100, score),
    reasonKey: seed % 2 === 0 ? REASON_KEYS.organizer.strongCandidate : REASON_KEYS.organizer.relevantBackground,
  };
}
