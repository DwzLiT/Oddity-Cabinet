import { createClient } from '@supabase/supabase-js'

// Accept the URL even if it was copied from the Data API page with "/rest/v1/" on the end:
// supabase-js adds that path itself, so we strip it and any trailing slash.
const url = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '')
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// The anon key is public by design: Row Level Security decides what it can do.
// Never put the service_role key here.
export const isSupabaseConfigured = Boolean(url && anonKey)

export const supabase = isSupabaseConfigured ? createClient(url, anonKey) : null
