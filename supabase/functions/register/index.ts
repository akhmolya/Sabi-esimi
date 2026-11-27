import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders, hashToken, json } from '../_shared/http.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } })
const loginPattern = /^[a-zA-Zа-яА-ЯёЁәғқңөұүһіӘҒҚҢӨҰҮҺІ0-9._-]{2,32}$/u
const validRelations = new Set(['mama', 'papa', 'ata', 'aje', 'tate'])

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(request) })
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' }, request)

  let createdUserId: string | null = null
  try {
    const body = await request.json() as {
      token?: string; login?: string; password?: string; display_name?: string
      relation?: string; bootstrap?: boolean
    }
    const login = body.login?.trim() ?? ''
    const displayName = body.display_name?.trim() ?? ''
    const password = body.password ?? ''
    const relation = body.relation ?? ''
    if (!loginPattern.test(login) || password.length < 6 || password.length > 128 ||
      displayName.length < 1 || displayName.length > 60 || !validRelations.has(relation)) {
      return json(400, { error: 'invalid_registration_details' }, request)
    }
    const bootstrap = body.bootstrap === true
    if (!bootstrap && (!body.token || body.token.length < 32 || body.token.length > 256)) {
      return json(400, { error: 'invalid_invite' }, request)
    }

    const email = `${login.toLocaleLowerCase()}@sabige.local`
    const { data: userData, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { login },
    })
    if (createError) return json(409, { error: 'login_unavailable' }, request)
    createdUserId = userData.user.id

    const tokenHash = bootstrap ? null : await hashToken(body.token!)
    const { error: profileError } = await admin.rpc('register_profile', {
      p_user_id: createdUserId,
      p_login: login,
      p_display_name: displayName,
      p_relation: relation,
      p_token_hash: tokenHash,
      p_bootstrap: bootstrap,
    })
    if (profileError) {
      const { error: rollbackError } = await admin.auth.admin.deleteUser(createdUserId)
      if (rollbackError) console.error('Registration rollback failed', rollbackError.message)
      createdUserId = null
      const code = profileError.message.includes('bootstrap_closed') ? 409 : 400
      return json(code, { error: profileError.message.includes('bootstrap_closed') ? 'bootstrap_closed' : 'invalid_invite' }, request)
    }
    return json(201, { ok: true }, request)
  } catch (error) {
    if (createdUserId) {
      const { error: rollbackError } = await admin.auth.admin.deleteUser(createdUserId)
      if (rollbackError) console.error('Registration rollback failed', rollbackError.message)
    }
    console.error('Registration request failed', error)
    return json(500, { error: 'registration_failed' }, request)
  }
})
