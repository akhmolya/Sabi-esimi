import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders, hashToken, json } from '../_shared/http.ts'

const url = Deno.env.get('SUPABASE_URL')!
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(url, serviceKey, { auth: { persistSession: false } })

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' })
  try {
    const authorization = request.headers.get('Authorization')
    if (!authorization) return json(401, { error: 'unauthorized' })
    const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } })
    const { data: { user }, error: userError } = await userClient.auth.getUser()
    if (userError || !user) return json(401, { error: 'unauthorized' })

    const body = await request.json() as { for_name?: string; relation?: string }
    const forName = body.for_name?.trim() ?? ''
    if (!forName || forName.length > 60 || !['mama', 'papa', 'ata', 'aje', 'tate'].includes(body.relation ?? '')) {
      return json(400, { error: 'invalid_invite_details' })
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
      return json(403, { error: 'organizer_required' })
    }
    const origin = Deno.env.get('APP_ORIGIN') ?? request.headers.get('origin') ?? ''
    return json(201, { url: `${origin.replace(/\/$/, '')}/join/${token}` })
  } catch (error) {
    console.error('Invite creation failed', error)
    return json(500, { error: 'invite_creation_failed' })
  }
})
