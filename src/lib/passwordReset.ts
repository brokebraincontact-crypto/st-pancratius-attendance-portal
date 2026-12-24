import { createClient } from '@supabase/supabase-js';

// Password-reset emails use their own client. The normal portal client (PKCE) makes links that only
// work in the browser that asked for them, which fails when a teacher opens the email in another app
// or on another device. This client keeps nothing on the device and never touches the portal login.
export function createPasswordResetClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: {
      flowType: 'implicit',
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'st-pancratius-password-reset',
    },
  });
}
