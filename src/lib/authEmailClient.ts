import { createClient } from '@supabase/supabase-js';

// Confirmation and password-reset emails use their own client. The portal client stores its session
// in cookies with the PKCE flow, which makes a one-time email link work only in the browser that
// asked for it. This client keeps nothing on the device and never touches the portal session.
// Each page passes its own storage key so two pages never share one client instance.
export function createAuthEmailClient(storageKey: string) {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: {
      flowType: 'implicit',
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey,
    },
  });
}
