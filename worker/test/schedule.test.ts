import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_PUSH_CONFIG, dueAt, inQuietHours, messageFor, normalizeConfig, planForDate, pushPayload, splitFor, type PushConfig } from '../../src/push/schedule.ts'

// 2026-12-07 is a Monday. Africa/Tunis is UTC+1 all year.
const at = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00+01:00`)
const cfg = (patch: Partial<PushConfig> = {}): PushConfig =>
  normalizeConfig({
    ...DEFAULT_PUSH_CONFIG,
    gym: { ...DEFAULT_PUSH_CONFIG.gym, enabled: true, days: [1, 2, 3, 4, 5, 6], anchorDate: '2026-12-07', anchorIndex: 1 },
    ...patch,
  })

test('PPL rotation counts gym days only (Sunday is skipped)', () => {
  const c = cfg()
  assert.equal(splitFor(c.gym, '2026-12-07'), 'Pull') // anchor
  assert.equal(splitFor(c.gym, '2026-12-08'), 'Legs')
  assert.equal(splitFor(c.gym, '2026-12-09'), 'Push')
  assert.equal(splitFor(c.gym, '2026-12-13'), null) // Sunday
  assert.equal(splitFor(c.gym, '2026-12-14'), 'Pull') // next Monday: 6 gym days later, 6 % 3 = 0
  assert.equal(splitFor(c.gym, '2026-12-05'), 'Push') // Saturday before the anchor
})

test('gym-relative reminders on a gym day, none on a rest day', () => {
  const c = cfg()
  const ids = (d: string) => planForDate(c, d).map((p) => `${p.time} ${p.id}`)
  assert.deepEqual(ids('2026-12-07'), [
    '08:00 morning',
    '13:00 lunch',
    '16:00 logCheck',
    '16:30 preGym',
    '17:40 leave',
    '19:15 postGym',
    '20:30 dinner',
    '21:00 protein',
    '22:30 dayCheck',
  ])
  assert.ok(!ids('2026-12-13').some((s) => /preGym|leave|postGym/.test(s)))
  assert.ok(ids('2026-12-13').includes('20:00 backup')) // Sunday
})

test('due at the right Tunis minute, with split in the text', () => {
  const { due } = dueAt(cfg(), null, at('2026-12-07', '17:40'))
  assert.equal(due.length, 1)
  assert.equal(due[0].title, 'Pull day. Time to go 💪')
  assert.equal(dueAt(cfg(), null, at('2026-12-07', '17:41')).due.length, 0)
  // 07:00 UTC is 08:00 in Tunis
  assert.equal(dueAt(cfg(), null, new Date('2026-12-07T07:00:00Z')).due[0]?.id, 'morning')
  assert.equal(dueAt(cfg(), null, at('2026-12-13', '08:00')).due[0]?.title, 'Rest day 😌')
})

test('Layer 3 skips only what is already done, and only with today’s checkmarks', () => {
  const c = cfg()
  const lunchDone = { date: '2026-12-07', meals: ['breakfast', 'lunch'] as const, proteinHit: false }
  const status = { ...lunchDone, meals: [...lunchDone.meals] }
  assert.equal(dueAt(c, status, at('2026-12-07', '13:00')).due.length, 0)
  assert.equal(dueAt(c, status, at('2026-12-07', '16:00')).due.length, 0) // logCheck: lunch logged
  assert.equal(dueAt(c, status, at('2026-12-07', '21:00')).due.length, 1) // protein not hit
  assert.equal(dueAt(c, { ...status, proteinHit: true }, at('2026-12-07', '21:00')).due.length, 0)
  assert.equal(dueAt(c, { ...status, date: '2026-12-06' }, at('2026-12-07', '13:00')).due.length, 1) // stale
  assert.equal(dueAt({ ...c, smartSkip: false }, status, at('2026-12-07', '13:00')).due.length, 1) // opted out
})

test('quiet hours and pause', () => {
  const c = cfg()
  assert.ok(inQuietHours(c, '23:45') && inQuietHours(c, '02:00') && !inQuietHours(c, '07:30') && !inQuietHours(c, '22:30'))
  const late = cfg({ reminders: { ...DEFAULT_PUSH_CONFIG.reminders, dayCheck: { enabled: true, time: '23:45' } } })
  assert.deepEqual(dueAt(late, null, at('2026-12-07', '23:45')).skipped, ['dayCheck: quiet hours'])
  assert.equal(dueAt(cfg({ pausedUntil: '2026-12-07' }), null, at('2026-12-07', '13:00')).due.length, 0)
  assert.equal(dueAt(cfg({ pausedUntil: '2026-12-06' }), null, at('2026-12-07', '13:00')).due.length, 1)
})

test('normalizeConfig survives junk', () => {
  const c = normalizeConfig({ gym: { splits: ['', 5, 'Upper', 'Lower'], days: [9, 2, 2], time: '25:00', anchorIndex: 7 }, quiet: 'x' })
  assert.deepEqual(c.gym.splits, ['Upper', 'Lower'])
  assert.deepEqual(c.gym.days, [2])
  assert.equal(c.gym.time, '18:00')
  assert.equal(c.gym.anchorIndex, 0)
  assert.equal(c.quiet.start, '23:30')
})

test('payload is a classic push message the service worker rewrites', () => {
  const p = pushPayload(messageFor(cfg(), 'lunch', '2026-12-07'), 'https://example.org/app/')
  assert.deepEqual(Object.keys(p).sort(), ['body', 'tag', 'title', 'url'])
  assert.equal(p.url, 'https://example.org/app/#/log?meal=lunch&r=lunch')
  assert.equal(p.tag, 'gf-lunch')
})
