// Checks shared by the sign-in forms and the server, so both give the same clear messages.

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@.]{2,24}$/;

export function normaliseEmail(raw: unknown) {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

/** null when fine, otherwise the message to show. */
export function emailProblem(email: string) {
  if (!email) return 'Enter your email address.';
  return EMAIL.test(email) ? null : "That email address doesn't look right.";
}

export function passwordProblem(password: unknown) {
  if (typeof password !== 'string' || !password) return 'Enter a password.';
  if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters for your password.`;
  if (password.length > PASSWORD_MAX) return `Keep your password under ${PASSWORD_MAX} characters.`;
  return null;
}

export function nameProblem(name: unknown) {
  const n = typeof name === 'string' ? name.trim() : '';
  if (n.length < 2) return 'Enter your name.';
  return n.length > 60 ? 'Keep your name under 60 characters.' : null;
}

export type AddressInput = { name: string; phone: string; line1: string; area: string; parish: string };
const ADDRESS_FIELDS: (keyof AddressInput)[] = ['name', 'phone', 'line1', 'area', 'parish'];

/** A delivery address with every field trimmed, or a message saying what's missing. */
export function cleanAddress(raw: unknown): { address: AddressInput } | { problem: string } {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out = {} as AddressInput;
  for (const key of ADDRESS_FIELDS) {
    const v = typeof r[key] === 'string' ? (r[key] as string).trim() : '';
    if (v.length < 2) return { problem: 'Fill in every address field first.' };
    if (v.length > 80) return { problem: 'Keep each address field under 80 characters.' };
    out[key] = v;
  }
  if (!/^[0-9+()\-\s]{7,20}$/.test(out.phone)) return { problem: "That phone number doesn't look right." };
  return { address: out };
}
