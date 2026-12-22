import { describe, expect, it } from 'vitest';
import type { Session, UserIdentity } from '@supabase/supabase-js';
import { signUpOutcome } from './signUpOutcome';

const session = { access_token: 'x' } as Session;
const identity = { id: '1' } as UserIdentity;

describe('signUpOutcome', () => {
  it('signs in when confirmation is off', () => {
    expect(signUpOutcome({ session, user: { identities: [identity] } })).toBe('signed-in');
  });
  it('asks for confirmation when a new user has no session', () => {
    expect(signUpOutcome({ session: null, user: { identities: [identity] } })).toBe('confirm-email');
  });
  it('recognises the placeholder user of an existing account', () => {
    expect(signUpOutcome({ session: null, user: { identities: [] } })).toBe('already-registered');
  });
  it('is incomplete without a user', () => {
    expect(signUpOutcome({ session: null, user: null })).toBe('incomplete');
  });
});
