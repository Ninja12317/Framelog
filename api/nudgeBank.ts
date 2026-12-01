export type NudgeSlotId =
  | 'slot_1_morning'
  | 'slot_2_afternoon'
  | 'slot_3_evening_streak'
  | 'slot_3_evening_logged'
  | 'slot_4_prime_evening'
  | 'slot_5_late_night';

export interface NudgeCopy {
  title: string;
  body: string;
  url: string;
}

export interface IstClockSnapshot {
  todayIST: string; // YYYY-MM-DD
  hourIST: number; // 0-23
  minuteIST: number; // 0-59
  totalMinutesIST: number; // 0-1439
  dayOfYearIST: number; // 1-366
  timeLabelIST: string; // HH:MM IST
}

export interface UserPushScheduleInput {
  uid: string;
  reminderEnabled: boolean;
  reminderTime: string; // "HH:MM"
  funNudgesEnabled: boolean;
  funNudgeCount: 4 | 5;
  hasLoggedToday: boolean;
  sentSlotsToday: string[];
}

export interface DuePushJob {
  slotId: string;
  tag: string;
  nudge: NudgeCopy;
}

/**
 * Zomato / Swiggy / Rapido-style witty creator push notification library.
 * 54 original variations across 5 daily IST slots (+ logged-in 6 PM bonus hype slot for 5x/day).
 */
export const NUDGE_BANK: Record<NudgeSlotId, NudgeCopy[]> = {
  // SLOT 1 — MORNING KICKOFF (10:30 AM IST)
  slot_1_morning: [
    {
      title: 'Chai garam, GPU ready? ☕🎬',
      body: 'Prompt likho, episode nikalo. Aaj ka pehla frame wait kar raha hai.',
      url: '/?tab=log',
    },
    {
      title: 'Scene 1, Take 1 ✨',
      body: "Even Hollywood needed a timeline. Let's make today's episode unforgettable.",
      url: '/?tab=log',
    },
    {
      title: 'Good morning, Director 🎥',
      body: "Your characters didn't render themselves overnight. Time to roll!",
      url: '/?tab=log',
    },
    {
      title: 'KukuFM & Story TV audience jag gayi hai ☀️',
      body: 'New cliffhanger loading? Lock in Episode 1 before lunch hits.',
      url: '/?tab=log',
    },
    {
      title: 'Prompt game strong rakho aaj ⚡',
      body: 'One crisp scene at a time—your monthly goal meter is ready to climb.',
      url: '/?tab=dashboard',
    },
    {
      title: 'Action bolne ka time aa gaya 🎬',
      body: 'Clear desk, sharp story, zero render crashes. Manifesting smooth exports today!',
      url: '/?tab=log',
    },
    {
      title: 'Fresh timeline, fresh banger 🔥',
      body: 'Yesterday’s frames are history. Drop today’s first MIN:SEC whenever you wrap.',
      url: '/?tab=log',
    },
    {
      title: 'Subah subah main character energy 🌟',
      body: 'Great AI shows are built in quiet morning sprints. Let’s cook!',
      url: '/?tab=dashboard',
    },
    {
      title: 'Coffee in, pixels out ☕🎞️',
      body: 'Your streak loves an early win. Knock out the first cut before noon.',
      url: '/?tab=log',
    },
  ],

  // SLOT 2 — AFTERNOON ENERGY / RENDER WIT (2:00 PM IST)
  slot_2_afternoon: [
    {
      title: 'Render bar 99% pe atka hai? 💀',
      body: 'Take a breath, sip water, and log whatever episode you just crushed.',
      url: '/?tab=log',
    },
    {
      title: 'Lunch done. Plot twist pending 🍜',
      body: 'Half the day is gone—drop your finished MIN:SEC before you forget!',
      url: '/?tab=log',
    },
    {
      title: 'AI ne 6 ungliyan bana di? 😅',
      body: 'Chalta hai bro, regenerate karo aur aage badho. Creative flow strong hai!',
      url: '/?tab=log',
    },
    {
      title: 'Midday director check-in 🎬',
      body: 'Finished an episode before the post-lunch slump? Log it in 10 seconds flat.',
      url: '/?tab=log',
    },
    {
      title: 'Ctrl+S dabaya ya sirf bhagwan bharose? 🙏',
      body: 'Save your project AND save your finished episode duration in FrameLog.',
      url: '/?tab=log',
    },
    {
      title: 'Character face consistency = Olympic sport 🏅',
      body: 'Respect for surviving 14 retries. Don’t forget to log the final cut!',
      url: '/?tab=log',
    },
    {
      title: 'Afternoon momentum check ⚡',
      body: 'One clean episode right now makes evening feel effortless. Keep rolling!',
      url: '/?tab=dashboard',
    },
    {
      title: 'Timeline messy, output classy 😎',
      body: 'Nobody sees the 40 failed generations—only the final MIN:SEC. Log your win!',
      url: '/?tab=log',
    },
    {
      title: 'Export ho gaya? Trophy claim karo 🏆',
      body: 'Every finished minute stacks toward your monthly target. Drop it in FrameLog.',
      url: '/?tab=log',
    },
  ],

  // SLOT 3 — EVENING STREAK CHECK (USER'S CHOSEN TIME, DEFAULT 6:00 PM IST — ONLY IF 0 LOGS TODAY)
  slot_3_evening_streak: [
    {
      title: 'Aaj ka log kahan hai bhai? 🔥',
      body: "Your streak is staring at the clock. Log today's episode in 10 seconds!",
      url: '/?tab=log',
    },
    {
      title: "Don't break the streak! ⚡",
      body: "Even a 2-minute episode counts. Tap to lock in today's creative flow.",
      url: '/?tab=log',
    },
    {
      title: '6 PM Check-in 🎬',
      body: 'Zero episodes logged today so far. Record your work before evening slips away!',
      url: '/?tab=log',
    },
    {
      title: 'Streak rescue mission active 🚨',
      body: 'You worked hard today—don’t let an unlogged day reset your heatmap!',
      url: '/?tab=log',
    },
    {
      title: 'FrameLog khaali pada hai aaj 👀',
      body: 'Creation, correction, ya extra revision—jo bhi kiya, 10 sec mein log kar lo.',
      url: '/?tab=log',
    },
    {
      title: 'Clock’s ticking, Director ⏳',
      body: 'Zero entries for today so far. Tap now and keep that Volt streak glowing!',
      url: '/?tab=log',
    },
    {
      title: 'Aaj ka episode register nahi hua 🎞️',
      body: 'Quick pit stop: log your MIN:SEC now so your WhatsApp update is ready later.',
      url: '/?tab=log',
    },
    {
      title: 'Your future self wants this log 📈',
      body: 'Monthly reports love consistency. Add today’s work before dinner plans take over.',
      url: '/?tab=log',
    },
    {
      title: 'Streak bachao yojana 🛡️🔥',
      body: 'One quick log keeps your daily chain unbroken. Takes less time than one render!',
      url: '/?tab=log',
    },
  ],

  // SLOT 3 BONUS — 6:00 PM IST HYPE NUDGE (5x/day mode ONLY when user ALREADY logged today)
  slot_3_evening_logged: [
    {
      title: 'Streak already safe? Legend behaviour 🔥',
      body: 'Chai break earned! Check your Insights tab to see today’s pace jump.',
      url: '/?tab=insights',
    },
    {
      title: 'Shaam ki chai + green heatmap ☕💚',
      body: 'Today’s episode is already in the bag. Bonus cut coming or chilling soon?',
      url: '/?tab=dashboard',
    },
    {
      title: 'Productivity level: Blockbuster 🎬',
      body: 'Already logged today—your monthly target bar is smiling right now.',
      url: '/?tab=insights',
    },
    {
      title: 'Director sahab on fire today ⚡',
      body: 'If another revision dropped in the afternoon, you can stack it in 5 seconds.',
      url: '/?tab=log',
    },
    {
      title: '6 PM vibe check: Crushing it 😎',
      body: 'Episode logged, streak protected. One more quick cut or wrap strong!',
      url: '/?tab=dashboard',
    },
    {
      title: 'Pocket FM & Story TV speedrun 🏃‍♂️💨',
      body: 'You’re already on the board today. Tap to see your updated monthly hours.',
      url: '/?tab=insights',
    },
    {
      title: 'Clean execution today ✨',
      body: 'Consistency beats burnout every single month. Proud of today’s output!',
      url: '/?tab=dashboard',
    },
    {
      title: 'Half-century pace loading 📈',
      body: 'Already logged today’s work—check how close you are to this month’s goal.',
      url: '/?tab=insights',
    },
  ],

  // SLOT 4 — PRIME EVENING CREATOR QUOTE / WIT (8:30 PM IST)
  slot_4_prime_evening: [
    {
      title: "Client bola: 'Bas ek chhota change' 😭",
      body: 'Stay strong, legend. Log it in Extra Corrections—proof matters.',
      url: '/?tab=log',
    },
    {
      title: 'Every minute adds up 📈',
      body: 'Small daily episodes turn into massive monthly hours. Check your progress!',
      url: '/?tab=insights',
    },
    {
      title: 'KukuFM & Story TV vibes 🎧',
      body: 'Audiences binge in 5 minutes what took you hours of craft. Respect the grind.',
      url: '/?tab=dashboard',
    },
    {
      title: 'Final_v2_FINAL_pakka_final.mp4 💀',
      body: 'We’ve all been there. Drop that finished duration into FrameLog and breathe!',
      url: '/?tab=log',
    },
    {
      title: 'Prime time reflection ✨',
      body: 'Look at your monthly chart—every single frame you rendered is compounding.',
      url: '/?tab=insights',
    },
    {
      title: 'Voiceover sync + visuals tight? 🎯',
      body: 'That’s cinema, bro. Log the episode count while the numbers are fresh.',
      url: '/?tab=log',
    },
    {
      title: 'Revision round 3 survivor badge 🎖️',
      body: 'Extra corrections aren’t wasted time—track them cleanly in your daily report.',
      url: '/?tab=log',
    },
    {
      title: 'Storytellers build empires 🎬🔥',
      body: 'Another evening of turning prompts into binge-worthy episodes. Keep going!',
      url: '/?tab=dashboard',
    },
    {
      title: 'Dinner ke baad ya dinner se pehle? 🍽️',
      body: 'Quick 10-second log now = zero math headaches when copying your daily update.',
      url: '/?tab=log',
    },
  ],

  // SLOT 5 — LATE NIGHT WRAP-UP (10:30 PM IST)
  slot_5_late_night: [
    {
      title: 'Pack up, Director 🌙',
      body: "Before you close the laptop, log today's final MIN:SEC and copy your WhatsApp update.",
      url: '/?tab=dashboard',
    },
    {
      title: 'Night owl editor spotted 🦉',
      body: 'Export complete? Save your log, protect your streak, and get some solid sleep.',
      url: '/?tab=log',
    },
    {
      title: 'WhatsApp daily report ready hai? 💬⚡',
      body: 'One tap on Dashboard copies your full clean client update. Wrap up like a pro!',
      url: '/?tab=dashboard',
    },
    {
      title: 'GPU ko bhi neend chahiye bro 😴💻',
      body: 'Log today’s final episode duration, hit copy, and call it a winning day.',
      url: '/?tab=dashboard',
    },
    {
      title: 'Midnight se pehle streak lock karo 🔒🔥',
      body: 'Final call for today’s date—make sure every finished scene is recorded.',
      url: '/?tab=log',
    },
    {
      title: 'Lights out on today’s timeline 🎬🌙',
      body: 'Quick check on History or Dashboard, then recharge for tomorrow’s banger.',
      url: '/?tab=history',
    },
    {
      title: 'Good work today, Creator 🙌',
      body: 'Big episodes or tiny fixes—every logged session builds your studio track record.',
      url: '/?tab=insights',
    },
    {
      title: 'Kal ka cliffhanger kal dekhenge 🌃',
      body: 'Save today’s final numbers in FrameLog and let your brain render dreams instead.',
      url: '/?tab=dashboard',
    },
    {
      title: 'End-of-day director sign-off ✅',
      body: '10 seconds to log any last-minute cut and grab your crisp WhatsApp summary.',
      url: '/?tab=dashboard',
    },
  ],
};

export const DAILY_FUN_SLOTS: ReadonlyArray<{
  slotId: Exclude<NudgeSlotId, 'slot_3_evening_streak'>;
  timeHHMM: string;
  totalMinutes: number;
  requiresFivePerDay?: boolean;
  onlyIfAlreadyLogged?: boolean;
}> = [
  { slotId: 'slot_1_morning', timeHHMM: '10:30', totalMinutes: 10 * 60 + 30 },
  { slotId: 'slot_2_afternoon', timeHHMM: '14:00', totalMinutes: 14 * 60 },
  {
    slotId: 'slot_3_evening_logged',
    timeHHMM: '18:00',
    totalMinutes: 18 * 60,
    requiresFivePerDay: true,
    onlyIfAlreadyLogged: true,
  },
  { slotId: 'slot_4_prime_evening', timeHHMM: '20:30', totalMinutes: 20 * 60 + 30 },
  { slotId: 'slot_5_late_night', timeHHMM: '22:30', totalMinutes: 22 * 60 + 30 },
];

export const TEST_PUSH_NUDGE: NudgeCopy = {
  title: 'FrameLog Push Live ⚡🎬',
  body: 'Boom! Real background notifications are connected—even when your phone is locked.',
  url: '/?tab=log',
};

/**
 * Deterministic 32-bit FNV-1a string hash for per-user nudge rotation offsets.
 */
export function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Picks a witty notification cleanly rotated by dayOfYear + user hash
 * so the same user never receives the same joke two days in a row.
 */
export function pickNudgeForSlot(
  slotId: NudgeSlotId,
  dayOfYearIST: number,
  uid: string
): NudgeCopy {
  const pool = NUDGE_BANK[slotId];
  const userOffset = hashString(`${uid}:${slotId}`);
  const index = (Math.max(0, Math.floor(dayOfYearIST)) + userOffset) % pool.length;
  return pool[index];
}

/**
 * Converts any JS Date into an exact Asia/Kolkata (IST, UTC+05:30) clock snapshot.
 */
export function getIstClockSnapshot(now: Date = new Date()): IstClockSnapshot {
  const IST_OFFSET_MS = 330 * 60 * 1000;
  const ist = new Date(now.getTime() + IST_OFFSET_MS);

  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth(); // 0-indexed
  const day = ist.getUTCDate();
  const hourIST = ist.getUTCHours();
  const minuteIST = ist.getUTCMinutes();

  const pad = (n: number) => String(n).padStart(2, '0');
  const todayIST = `${year}-${pad(month + 1)}-${pad(day)}`;
  const timeLabelIST = `${pad(hourIST)}:${pad(minuteIST)} IST`;

  const startOfYearUtc = Date.UTC(year, 0, 0);
  const currentDayUtc = Date.UTC(year, month, day);
  const dayOfYearIST = Math.floor((currentDayUtc - startOfYearUtc) / 86_400_000);

  return {
    todayIST,
    hourIST,
    minuteIST,
    totalMinutesIST: hourIST * 60 + minuteIST,
    dayOfYearIST,
    timeLabelIST,
  };
}

/**
 * Parses "HH:MM" safely into minutes since midnight (fallback 18:00 = 1080).
 */
export function parseTimeHHMM(timeStr: unknown, fallbackMinutes = 18 * 60): number {
  if (typeof timeStr !== 'string' || !/^\d{2}:\d{2}$/.test(timeStr)) {
    return fallbackMinutes;
  }
  const [hh, mm] = timeStr.split(':').map(Number);
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return fallbackMinutes;
  }
  return hh * 60 + mm;
}

/**
 * Checks whether currentMinutesIST falls inside the [targetMinutes, targetMinutes + windowMinutes) window.
 * Handles midnight rollover cleanly (e.g., 23:45 + 30 min wraps past 00:00).
 */
export function isWithinScheduleWindow(
  currentMinutesIST: number,
  targetMinutes: number,
  windowMinutes = 30
): boolean {
  const diff = (currentMinutesIST - targetMinutes + 1440) % 1440;
  return diff >= 0 && diff < windowMinutes;
}

/**
 * Computes which push notifications are due right now for a single subscribed user,
 * respecting 30-minute windows, deduplication via sentSlotsToday, streak logic, and 4x/5x preference.
 */
export function evaluateDuePushesForUser(
  user: UserPushScheduleInput,
  clock: IstClockSnapshot,
  windowMinutes = 30
): DuePushJob[] {
  const jobs: DuePushJob[] = [];
  const alreadySent = new Set(user.sentSlotsToday);

  // 1. Daily Streak Reminder (fires ONLY if enabled, within window of reminderTime, and 0 logs today)
  if (user.reminderEnabled && !user.hasLoggedToday) {
    const reminderMinutes = parseTimeHHMM(user.reminderTime, 18 * 60);
    const streakSlotKey = 'slot_3_evening_streak';
    if (
      !alreadySent.has(streakSlotKey) &&
      isWithinScheduleWindow(clock.totalMinutesIST, reminderMinutes, windowMinutes)
    ) {
      jobs.push({
        slotId: streakSlotKey,
        tag: 'framelog-streak-reminder',
        nudge: pickNudgeForSlot('slot_3_evening_streak', clock.dayOfYearIST, user.uid),
      });
    }
  }

  // 2. Daily Fun Creator Nudges (4x or 5x / day across IST time slots)
  if (user.funNudgesEnabled) {
    for (const slot of DAILY_FUN_SLOTS) {
      if (slot.requiresFivePerDay && user.funNudgeCount < 5) {
        continue;
      }
      if (slot.onlyIfAlreadyLogged && !user.hasLoggedToday) {
        continue;
      }
      if (alreadySent.has(slot.slotId)) {
        continue;
      }
      if (isWithinScheduleWindow(clock.totalMinutesIST, slot.totalMinutes, windowMinutes)) {
        jobs.push({
          slotId: slot.slotId,
          tag: `framelog-${slot.slotId}`,
          nudge: pickNudgeForSlot(slot.slotId, clock.dayOfYearIST, user.uid),
        });
      }
    }
  }

  return jobs;
}

/**
 * Merges newly sent slot IDs into the user's lastSentSlots map and prunes dates older than 7 days
 * so Firestore profile documents stay compact forever.
 */
export function buildUpdatedLastSentSlots(
  existing: unknown,
  todayIST: string,
  newlySentSlotIds: string[]
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  const todayMs = Date.parse(`${todayIST}T00:00:00Z`);
  const SEVEN_DAYS_MS = 7 * 86_400_000;

  if (existing && typeof existing === 'object' && !Array.isArray(existing)) {
    for (const [dateKey, value] of Object.entries(existing as Record<string, unknown>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !Array.isArray(value)) continue;
      const keyMs = Date.parse(`${dateKey}T00:00:00Z`);
      if (Number.isFinite(keyMs) && Number.isFinite(todayMs) && todayMs - keyMs <= SEVEN_DAYS_MS) {
        result[dateKey] = value.filter((item): item is string => typeof item === 'string');
      }
    }
  }

  const mergedToday = new Set<string>(result[todayIST] ?? []);
  for (const id of newlySentSlotIds) {
    mergedToday.add(id);
  }
  result[todayIST] = Array.from(mergedToday);

  return result;
}
