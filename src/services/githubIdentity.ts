import type { User } from '@supabase/supabase-js';

/**
 * GitHub username of a signed-in user, or '' if they did not sign in with GitHub.
 * Never guessed from an email address: that would show someone else's profile.
 */
export function getGithubUsername(user: Pick<User, 'identities'>): string {
  const github = user.identities?.find(i => i.provider === 'github');
  return github?.identity_data?.user_name || github?.identity_data?.preferred_username || '';
}
