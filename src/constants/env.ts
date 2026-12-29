const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

function readSupabaseConfig() {
  if (!url || !publishableKey || !/^sb_publishable_[\w-]+$/.test(publishableKey)) {
    return null;
  }

  try {
    const project = new URL(url);
    if (project.protocol !== 'https:' || project.origin !== url.replace(/\/$/, '')) {
      return null;
    }
    return { url: project.origin, publishableKey };
  } catch {
    return null;
  }
}

export const supabaseConfig = readSupabaseConfig();
