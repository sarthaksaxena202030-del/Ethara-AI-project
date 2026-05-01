// Supabase client singleton — import this everywhere you need DB/Auth access
import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

// Create and export the single Supabase client instance
export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey);
