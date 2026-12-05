import { ConvexError, v } from "convex/values";

export const CATEGORIES = [
  "Power tools",
  "Hand tools",
  "Garden",
  "Ladders & access",
  "Cleaning",
  "Camping & outdoor",
  "Kitchen",
  "Electronics",
  "Other",
] as const;

export const CONDITIONS = ["Like new", "Good", "Fair", "Worn"] as const;

export const category = v.union(...CATEGORIES.map((c) => v.literal(c)));
export const condition = v.union(...CONDITIONS.map((c) => v.literal(c)));

export const role = v.union(v.literal("admin"), v.literal("user"));

export const loanStatus = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("cancelled"),
  v.literal("returned"),
);

export const loanEvent = v.union(
  v.literal("loan.requested"),
  v.literal("loan.approved"),
  v.literal("loan.declined"),
  v.literal("loan.cancelled"),
  v.literal("loan.returned"),
);

export const automationKind = v.union(v.literal("notification"), v.literal("overdue_reminder"));

// Every action I want a record of. If it changes who has what, or who can do what, it is here.
export const AUDIT_ACTIONS = [
  "tool.created",
  "tool.updated",
  "tool.removed",
  "loan.requested",
  "loan.approved",
  "loan.declined",
  "loan.cancelled",
  "loan.returned",
  "user.trusted_granted",
  "user.trusted_revoked",
  "user.admin_granted",
  "user.role_changed",
] as const;
export const auditAction = v.union(...AUDIT_ACTIONS.map((a) => v.literal(a)));
export const auditTarget = v.union(v.literal("tool"), v.literal("loan"), v.literal("user"));
export const automationStatus = v.union(v.literal("sent"), v.literal("failed"));

export const LIMITS = {
  nameMin: 3,
  name: 80,
  description: 1000,
  note: 300,
  maxLoanDays: 30,
  maxAdvanceDays: 180,
  maxImages: 2,
  maxImageBytes: 5 * 1024 * 1024,
};

// I only accept normal photo formats. An SVG can carry a script inside it, so it is refused.
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * I turn a YYYY-MM-DD string into a UTC date. Formatting the result back and comparing it
 * catches dates that look right but do not exist, like 2026-02-31.
 */
export function parseDay(day: string): number | null {
  if (!DATE_RE.test(day)) return null;
  const ms = Date.parse(`${day}T00:00:00Z`);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString().slice(0, 10) === day ? ms : null;
}

export function todayUtc(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

export function daysBetween(fromDay: string, toDay: string): number {
  const a = parseDay(fromDay);
  const b = parseDay(toDay);
  if (a === null || b === null) throw new Error("Invalid date");
  return Math.round((b - a) / DAY_MS);
}

/** Both ranges include their last day. They clash when each one starts before the other ends. */
export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string) {
  return aStart <= bEnd && bStart <= aEnd;
}

/**
 * All free text from users passes through here before I save it. I trim it, check the
 * length, and remove control characters so nobody can hide odd bytes in a description.
 * Line breaks are kept because a description or a note can have more than one line.
 */
export function cleanText(value: string, field: string, max: number, required = true, min = 1): string {
  const text = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
  if (required && text.length === 0) throw new ConvexError(`${field} is required.`);
  if (text.length > 0 && text.length < min) throw new ConvexError(`${field} must be at least ${min} characters.`);
  if (text.length > max) throw new ConvexError(`${field} must be ${max} characters or fewer.`);
  return text;
}

/**
 * For names and anything else that must stay on one line. Tool names end up in email
 * subjects, and a line break there could be used to add fake headers to the email, so I
 * squeeze every run of white space down to one space first.
 */
export function cleanLine(value: string, field: string, max: number, required = true, min = 1): string {
  return cleanText(value.replace(/\s+/g, " "), field, max, required, min);
}

export function addDays(day: string, days: number): string {
  const ms = parseDay(day);
  if (ms === null) throw new Error("Invalid date");
  return new Date(ms + days * DAY_MS).toISOString().slice(0, 10);
}
