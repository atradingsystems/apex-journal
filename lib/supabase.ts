import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseKey);

export type Trade = {
  id: string;
  user_id: string;
  date: string;
  instrument: string;
  direction: 'LONG' | 'SHORT';
  entry: number;
  exit: number;
  stop: number;
  target: number;
  quantity: number;
  pnl: number;
  commission: number;
  net_pnl: number;
  rr: number;
  result: 'WIN' | 'LOSS' | 'BE';
  setup: string;
  notes: string;
  created_at: string;
};
