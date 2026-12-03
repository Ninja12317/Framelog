export type CreatorTierFinish = 'early' | 'mid' | 'top';

export type CreatorTierId =
  | 'rookie-cutter'
  | 'rising-creator'
  | 'episodic-pro'
  | 'master-producer'
  | 'studio-legend';

export interface CreatorTierDefinition {
  id: CreatorTierId;
  rank: number;
  name: string;
  shortCode: string;
  finish: CreatorTierFinish;
  minMinutes: number;
  minBadges: number;
  tagline: string;
}

export const CREATOR_TIERS: readonly CreatorTierDefinition[] = [
  {
    id: 'rookie-cutter',
    rank: 1,
    name: 'Rookie Cutter',
    shortCode: 'T1',
    finish: 'early',
    minMinutes: 0,
    minBadges: 0,
    tagline: 'Entry studio desk — logging first production frames.',
  },
  {
    id: 'rising-creator',
    rank: 2,
    name: 'Rising Creator',
    shortCode: 'T2',
    finish: 'early',
    minMinutes: 30,
    minBadges: 2,
    tagline: 'Consistent episode output across active shows.',
  },
  {
    id: 'episodic-pro',
    rank: 3,
    name: 'Episodic Pro',
    shortCode: 'T3',
    finish: 'mid',
    minMinutes: 120,
    minBadges: 4,
    tagline: 'High-tempo showrunner rhythm with multi-hour runtime.',
  },
  {
    id: 'master-producer',
    rank: 4,
    name: 'Master Producer',
    shortCode: 'T4',
    finish: 'top',
    minMinutes: 300,
    minBadges: 7,
    tagline: 'Commanding studio volume and precision delivery pace.',
  },
  {
    id: 'studio-legend',
    rank: 5,
    name: 'Studio Legend',
    shortCode: 'T5',
    finish: 'top',
    minMinutes: 600,
    minBadges: 10,
    tagline: 'Apex FrameLog production mastery — 600+ runtime mins.',
  },
] as const;

export interface CreatorTierDetails {
  current: CreatorTierDefinition;
  next: CreatorTierDefinition | null;
  currentMinutes: number;
  minutesToNextTier: number;
  progressPercent: number;
  isMaxTier: boolean;
}

const TIER_ALIASES: Record<string, CreatorTierId> = {
  'rookie cutter': 'rookie-cutter',
  'rising creator': 'rising-creator',
  'episodic pro': 'episodic-pro',
  'studio pro': 'episodic-pro',
  'master producer': 'master-producer',
  'studio legend': 'studio-legend',
};

export function resolveTierDefinition(tierName: string): CreatorTierDefinition {
  const normalized = (tierName || '').trim().toLowerCase();
  const mappedId = TIER_ALIASES[normalized];
  if (mappedId) {
    const match = CREATOR_TIERS.find((tier) => tier.id === mappedId);
    if (match) return match;
  }
  return CREATOR_TIERS[0];
}

export function getCreatorTierDetails(
  tierName: string,
  totalLoggedSeconds: number
): CreatorTierDetails {
  const current = resolveTierDefinition(tierName);
  const currentIndex = CREATOR_TIERS.findIndex((t) => t.id === current.id);
  const next =
    currentIndex >= 0 && currentIndex < CREATOR_TIERS.length - 1
      ? CREATOR_TIERS[currentIndex + 1]
      : null;

  const safeSecs =
    Number.isFinite(totalLoggedSeconds) && totalLoggedSeconds > 0
      ? totalLoggedSeconds
      : 0;
  const currentMinutes = Math.floor(safeSecs / 60);

  if (!next) {
    return {
      current,
      next: null,
      currentMinutes,
      minutesToNextTier: 0,
      progressPercent: 100,
      isMaxTier: true,
    };
  }

  const minutesToNextTier = Math.max(0, next.minMinutes - currentMinutes);
  const span = Math.max(1, next.minMinutes - current.minMinutes);
  const rawProgress = ((currentMinutes - current.minMinutes) / span) * 100;
  const progressPercent = Math.max(0, Math.min(100, Math.round(rawProgress)));

  return {
    current,
    next,
    currentMinutes,
    minutesToNextTier,
    progressPercent,
    isMaxTier: false,
  };
}

export function formatMinutesLabel(minutes: number): string {
  const safe = Math.max(0, Math.floor(minutes));
  if (safe < 60) return `${safe}m`;
  const hrs = Math.floor(safe / 60);
  const rem = safe % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}
