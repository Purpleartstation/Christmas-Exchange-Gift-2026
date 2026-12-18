import type { Timestamp } from 'firebase/firestore';

export const DEFAULT_EVENT_ID = 'christmas-exchange-2026';
export const GIFT_BUDGET_PHP = 200;
export const BOOTSTRAPPED_ADMIN_EMAIL = 'purpleartstation@gmail.com';

export const CONSTRAINTS = {
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  EMAIL_REGEX: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  FULL_NAME_MIN: 2,
  FULL_NAME_MAX: 80,
  ANONYMOUS_NAME_MIN: 2,
  ANONYMOUS_NAME_MAX: 40,
  EMAIL_MAX: 160,
  EVENT_NAME_MIN: 2,
  EVENT_NAME_MAX: 100,
  WISHLIST_MIN_ITEMS: 1,
  WISHLIST_MAX_ITEMS: 10,
  WISHLIST_ITEM_MAX_LEN: 120,
  IMAGE_URL_MAX: 500,
} as const;

export type UserRole = 'participant' | 'admin';
export type UserStatus = 'active' | 'inactive';

export type EventStatus =
  | 'Registration Open'
  | 'Registration Closed'
  | 'Scheduled'
  | 'Spin in Progress'
  | 'Completed';

export type RegistrationStatus = 'open' | 'closed';
export type SpinMode = 'turn_queue' | 'self_service';
export type ParticipantRegistrationStatus = 'approved' | 'deactivated';
export type SpinStatus = 'pending' | 'completed';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ExchangeEvent {
  eventId: string;
  eventName: string;
  giftBudget: number;
  registrationStatus: RegistrationStatus;
  eventStatus: EventStatus;
  spinDate: string;
  spinTime: string;
  spinMode: SpinMode;
  turnOrder: string[];
  currentTurnIndex: number;
  participantCount: number;
  isPaused: boolean;
  drawLocked: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  createdBy: string;
}

export interface ParticipantRecord {
  participantId: string;
  eventId: string;
  userId: string;
  fullName: string;
  anonymousName?: string;
  email: string;
  wishlist: string[];
  wishlistImageUrl?: string | null;
  registrationStatus: ParticipantRegistrationStatus;
  spinStatus: SpinStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PublicRosterEntry {
  participantId: string;
  eventId: string;
  ownerUid: string;
  displayName: string;
  registrationStatus: ParticipantRegistrationStatus;
  spinStatus: SpinStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AssignmentRecord {
  assignmentId: string;
  eventId: string;
  giverId: string;
  giverName: string;
  recipientId: string | null;
  recipientName: string | null;
  recipientWishlist: string[] | null;
  recipientWishlistImageUrl?: string | null;
  sealedPayload: string;
  spinStatus: SpinStatus;
  spinCompletedAt: Timestamp | null;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AdminUnsealedAssignment {
  assignmentId: string;
  eventId: string;
  giverId: string;
  giverName: string;
  recipientId: string | null;
  recipientName: string | null;
  recipientRealName?: string | null;
  recipientWishlist: string[];
  recipientWishlistImageUrl?: string | null;
  spinStatus: string;
  spinCompletedAt: string | null;
}

export type AppPage =
  | 'welcome'
  | 'register'
  | 'login'
  | 'dashboard'
  | 'spin'
  | 'reveal'
  | 'admin'
  | 'admin-participants'
  | 'admin-settings'
  | 'admin-assignments';

export function sanitizeWishlist(items: string[]): string[] {
  return items
    .map((item) => item.trim().replace(/\s+/g, ' ').slice(0, CONSTRAINTS.WISHLIST_ITEM_MAX_LEN))
    .filter((item) => item.length > 0)
    .slice(0, CONSTRAINTS.WISHLIST_MAX_ITEMS);
}

export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, CONSTRAINTS.FULL_NAME_MAX);
}

export function normalizeAnonymousName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, CONSTRAINTS.ANONYMOUS_NAME_MAX);
}

export function sanitizeOptionalImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.length > CONSTRAINTS.IMAGE_URL_MAX) {
    throw new Error('Image URL is too long (maximum 500 characters).');
  }
  if (
    trimmed.startsWith('https://') ||
    /^\/api\/uploads\/wishlist\/[a-zA-Z0-9._-]+$/.test(trimmed)
  ) {
    return trimmed;
  }
  throw new Error('Please upload an image or provide a valid HTTPS image link.');
}

const CODENAME_ADJECTIVES = [
  'Frosty',
  'Velvet',
  'Starry',
  'Cocoa',
  'Amber',
  'Nordic',
  'Snowy',
  'Crimson',
  'Cedar',
  'Misty',
  'Golden',
  'Pine',
];

const CODENAME_NOUNS = [
  'Reindeer',
  'Lantern',
  'Finch',
  'Spruce',
  'Sleigh',
  'Mitten',
  'Bells',
  'Ginger',
  'Acorn',
  'Aurora',
  'Snowflake',
  'Robin',
];

export function suggestAnonymousName(): string {
  const adj = CODENAME_ADJECTIVES[Math.floor(Math.random() * CODENAME_ADJECTIVES.length)];
  const noun = CODENAME_NOUNS[Math.floor(Math.random() * CODENAME_NOUNS.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${adj}${noun}${num}`;
}
