import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders, json } from '../_shared/http.ts'

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(request) })
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' }, request)
  const { count, error } = await admin.from('profiles').select('id', { count: 'exact', head: true })
  if (error) {
    console.error('Bootstrap availability check failed', error)
    return json(500, { error: 'setup_check_failed' }, request)
  }
  return json(200, { available: count === 0 }, request)
})
