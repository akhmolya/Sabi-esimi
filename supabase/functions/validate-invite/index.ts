import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders, hashToken, json } from '../_shared/http.ts'

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(request) })
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' }, request)
  try {
    const { token } = await request.json() as { token?: string }
    if (!token || token.length < 32 || token.length > 256) return json(200, { valid: false }, request)
    const { data, error } = await admin.rpc('validate_invite', { p_token_hash: await hashToken(token) })
    if (error) throw error
    const invite = Array.isArray(data) ? data[0] : null
    return json(200, invite ? { valid: true, for_name: invite.for_name, relation: invite.relation } : { valid: false }, request)
  } catch (error) {
    console.error('Invite validation failed', error)
    return json(500, { error: 'invite_validation_failed' }, request)
  }
})
