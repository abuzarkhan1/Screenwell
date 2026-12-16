import assert from 'node:assert/strict'
import test from 'node:test'
import { createRateLimiter } from '../rate-limit.ts'

test('allows up to the limit inside a window and blocks beyond it', () => {
  const limiter = createRateLimiter(2, 1000)
  assert.equal(limiter.check('ip', 0), true)
  assert.equal(limiter.check('ip', 100), true)
  assert.equal(limiter.check('ip', 200), false)
  assert.equal(limiter.check('other', 200), true)
})

test('releases capacity after the window passes and resets keys', () => {
  const limiter = createRateLimiter(1, 1000)
  assert.equal(limiter.check('ip', 0), true)
  assert.equal(limiter.check('ip', 999), false)
  assert.equal(limiter.check('ip', 1001), true)
  limiter.reset('ip')
  assert.equal(limiter.check('ip', 1002), true)
  limiter.reset()
  assert.equal(limiter.check('ip', 1003), true)
})
