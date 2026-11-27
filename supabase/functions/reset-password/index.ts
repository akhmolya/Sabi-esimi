import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders, json } from '../_shared/http.ts'

const url = Deno.env.get('SUPABASE_URL')!
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(url, serviceKey, { auth: { persistSession: false } })

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(request) })
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' }, request)
  try {
    const authorization = request.headers.get('Authorization')
    const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
    if (!accessToken) return json(401, { error: 'unauthorized' }, request)
    const { data: { user }, error: userError } = await admin.auth.getUser(accessToken)
    if (userError || !user) return json(401, { error: 'unauthorized' }, request)
    const { data: actor, error: actorError } = await admin.from('profiles')
      .select('is_organizer,is_disabled').eq('id', user.id).maybeSingle()
    if (actorError) {
      console.error('Organizer check failed', actorError.message)
      return json(500, { error: 'authorization_check_failed' }, request)
    }
    if (!actor?.is_organizer || actor.is_disabled) return json(403, { error: 'organizer_required' }, request)

    const body = await request.json() as { profile_id?: string }
    if (!body.profile_id) return json(400, { error: 'missing_profile_id' }, request)
    const { data: target, error: targetError } = await admin.from('profiles').select('id').eq('id', body.profile_id).single()
    if (targetError || !target) return json(404, { error: 'participant_not_found' }, request)

    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@'
    const temporaryPassword = Array.from(crypto.getRandomValues(new Uint8Array(18)),
      (byte) => alphabet[byte % alphabet.length]).join('')
    const { error: updateError } = await admin.auth.admin.updateUserById(target.id, { password: temporaryPassword })
    if (updateError) throw updateError
    return json(200, { temporary_password: temporaryPassword }, request)
  } catch (error) {
    console.error('Password reset failed', error)
    return json(500, { error: 'password_reset_failed' }, request)
  }
})
