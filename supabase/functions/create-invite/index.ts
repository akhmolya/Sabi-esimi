import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders, hashToken, json } from '../_shared/http.ts'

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

    const body = await request.json() as { for_name?: string; relation?: string }
    const forName = body.for_name?.trim() ?? ''
    if (!forName || forName.length > 60 || !['mama', 'papa', 'ata', 'aje', 'tate'].includes(body.relation ?? '')) {
      return json(400, { error: 'invalid_invite_details' }, request)
    }
    const randomBytes = crypto.getRandomValues(new Uint8Array(32))
    const token = Array.from(randomBytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
    const { error } = await admin.rpc('create_invite', {
      p_token_hash: await hashToken(token),
      p_for_name: forName,
      p_relation: body.relation,
      p_created_by: user.id,
    })
    if (error) {
      console.error('Invite creation rejected', error.message)
      return json(403, { error: 'organizer_required' }, request)
    }
    return json(201, { token }, request)
  } catch (error) {
    console.error('Invite creation failed', error)
    return json(500, { error: 'invite_creation_failed' }, request)
  }
})
