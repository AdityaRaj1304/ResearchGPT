import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { CollectionType, StrategyType, RetrievedChunk } from "../types/api";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export interface SavedCollection {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  chroma_collection: CollectionType;
  default_strategy: StrategyType;
  created_at: string;
}

export interface SavedQuery {
  id: string;
  user_id: string;
  collection_id: string | null;
  query_text: string;
  chroma_collection: CollectionType;
  strategy: StrategyType;
  top_k: number;
  answer: string | null;
  chunks: RetrievedChunk[];
  created_at: string;
}

