interface EnvironmentVariables {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  N8N_WEBHOOK_URL?: string;
  RETELL_API_KEY?: string;
}

function validateEnvironmentVariables(): EnvironmentVariables {
  const requiredVars = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'];
  const missing = requiredVars.filter(varName => !import.meta.env[varName]);
  
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}\n` +
      'Please check your .env.local file and ensure all required variables are set.'
    );
  }

  return {
    SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
    SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY,
    N8N_WEBHOOK_URL: import.meta.env.VITE_N8N_WEBHOOK_URL,
    RETELL_API_KEY: import.meta.env.VITE_RETELL_API_KEY,
  };
}

export const env = validateEnvironmentVariables();