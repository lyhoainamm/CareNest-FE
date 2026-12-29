import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';

import { supabaseConfig } from '@/constants/env';

export const supabase = supabaseConfig
  ? createClient(supabaseConfig.url, supabaseConfig.publishableKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    })
  : null;
