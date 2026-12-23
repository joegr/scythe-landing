import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { test } from 'node:test'

// Asks a relay 7 times, each time as another caller, by the headers `as` gives. Nothing is stored: the email is invalid.
async function statuses(port, env, as) {
  const relay = spawn(process.execPath, ['server.js'], {
    cwd: import.meta.dirname,
    env: { PATH: process.env.PATH, GITHUB_TOKEN: 'x', SIGNUPS_REPO: 'x/x', ALLOWED_ORIGINS: 'https://page.example', PORT: port, ...env },
  })
  try {
    await new Promise((up) => relay.stdout.once('data', up))
    const out = []
    for (let i = 0; i < 7; i++) {
      const r = await fetch(`http://localhost:${port}/`, { method: 'POST', body: '{"email":"no"}', headers: { Origin: 'https://page.example', ...as(i) } })
      out.push(r.status)
    }
    return out
  } finally {
    relay.kill()
  }
}
const limited = [400, 400, 400, 400, 400, 429, 429]
const open = Array(7).fill(400)

test('callers are told apart by the header the host names', async () => {
  assert.deepEqual(await statuses(18081, { SCYTHE_CLIENT_IP_HEADER: 'X-Real-IP' }, (i) => ({ 'X-Real-IP': `203.0.113.${i}` })), open)
})

test('a caller can’t pose as others with a header the host doesn’t set', async () => {
  assert.deepEqual(await statuses(18082, {}, (i) => ({ 'Fly-Client-IP': `203.0.113.${i}` })), limited)
})

test('on Fly nothing needs setting', async () => {
  assert.deepEqual(await statuses(18083, { FLY_APP_NAME: 'scythe-signup' }, (i) => ({ 'Fly-Client-IP': `203.0.113.${i}` })), open)
})

test('in a list, only the entry the proxy added counts', async () => {
  assert.deepEqual(await statuses(18084, { SCYTHE_CLIENT_IP_HEADER: 'X-Forwarded-For' }, (i) => ({ 'X-Forwarded-For': `198.51.100.${i}, 203.0.113.1` })), limited)
})
