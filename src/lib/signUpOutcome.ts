import type { Session, User } from '@supabase/supabase-js';

export type SignUpOutcome = 'signed-in' | 'confirm-email' | 'already-registered' | 'incomplete';

/**
 * Reads a successful signUp response. It works with Supabase's "Confirm email"
 * setting on or off, so the setting can change without a new app version.
 *
 * Off: a session comes back. On: no session, just the new user. If the address
 * already has a confirmed account, Supabase then hides that behind a made-up
 * user with no identities instead of returning an error.
 */
export function signUpOutcome(data: {
  session: Session | null;
  user: Pick<User, 'identities'> | null;
}): SignUpOutcome {
  if (data.session) return 'signed-in';
  if (!data.user) return 'incomplete';
  return data.user.identities?.length === 0 ? 'already-registered' : 'confirm-email';
}
