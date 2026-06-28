// src/lib/auth.ts
// This file handles ALL login/register/logout using Supabase's secure system.

import { supabase } from './supabase';  // Linked to your existing supabase.ts file
import type { User } from '../types';

// REGISTER a new user
export async function registerWithSupabase(
  email: string,
  password: string,
  meta: { name: string; role: string; form?: string }
) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: meta },  // stores name/role in Supabase's user metadata
  });

  if (error) throw error;
  return data.user;  // Returns the user with a secure UUID string
}

// LOGIN an existing user
export async function loginWithSupabase(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) throw error;
  return data.user;
}

// LOGOUT
export async function logoutFromSupabase() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

// Get the currently logged-in user (for page refresh / persistence)
export async function getCurrentSession() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user ?? null;
}