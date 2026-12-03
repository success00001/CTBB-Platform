// Paste the project URL and public anon key from your Supabase project settings.
const SUPABASE_URL = "https://quyiubkviayyaklarhki.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_3-GPAz6Lo3aJHbTYsN5YHQ_Lmlsb5de";

// Initialize the client directly after the Supabase CDN script has loaded.
window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
