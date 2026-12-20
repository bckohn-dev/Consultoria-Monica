import {initializeApp, getApps} from 'firebase-admin/app'
import {getAuth} from 'firebase-admin/auth'

export const projectId = 'mcn-catalogo-sp-24bck'
const denied = status => Object.assign(Error(status===403 ? 'Conta sem acesso ao painel.' : 'Entre novamente.'),{status})

export function verifyAccount(token, account, emails) {
  if (!token.uid || !token.email || token.email_verified !== true ||
      !['password','google.com'].includes(token.firebase?.sign_in_provider) || !emails.includes(token.email.toLowerCase()))
    throw denied(403)
  if (!account || account.localId !== token.uid || account.email !== token.email ||
      account.emailVerified !== true || account.disabled || !Number.isSafeInteger(token.auth_time) ||
      !Number.isFinite(Number(account.validSince)) || token.auth_time < Number(account.validSince))
    throw denied(401)
}

export async function authenticate(header) {
  const raw = /^Bearer ([^\s]+)$/.exec(header)?.[1]
  if (!raw || raw.length > 8192) throw denied(401)
  const app = getApps().find(a=>a.name==='spark-panel') ||
    initializeApp({projectId},'spark-panel')
  // The SDK verifies Google's signature, expiry, audience and issuer locally.
  const claims = await getAuth(app).verifyIdToken(raw).catch(()=>{throw denied(401)})
  const emails = process.env.ADMIN_EMAILS.split(',').map(e=>e.trim().toLowerCase())
  if (!emails.includes(claims.email?.toLowerCase()) || claims.email_verified!==true) throw denied(403)
  const response = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+MCN_WEB_KEY,{
    method:'POST', redirect:'error', signal:AbortSignal.timeout(7000),
    headers:{'Content-Type':'application/json'}, body:JSON.stringify({idToken:raw})
  })
  if (!response.ok) throw denied(401)
  verifyAccount(claims,(await response.json()).users?.[0],emails)
  return {raw,uid:claims.uid,email:claims.email}
}
