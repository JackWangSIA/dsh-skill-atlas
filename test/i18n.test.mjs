import test from 'node:test'
import assert from 'node:assert/strict'
import { EN, ZH, formatMessage, translate } from '../src/i18n.js'

test('Chinese and English dictionaries contain the same non-empty keys', () => {
  assert.deepEqual(Object.keys(ZH).sort(), Object.keys(EN).sort())
  for (const [key, value] of Object.entries(ZH)) {
    assert.equal(typeof value, 'string', key)
    assert.ok(value.trim().length > 0, key + ' (zh)')
    assert.ok(EN[key].trim().length > 0, key + ' (en)')
  }
})

test('placeholders survive both translations and interpolation', () => {
  for (const key of Object.keys(ZH)) {
    const zhNames = [...ZH[key].matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort()
    const enNames = [...EN[key].matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort()
    assert.deepEqual(zhNames, enNames, 'placeholder mismatch for ' + key)
  }
  assert.equal(formatMessage('Hello {name}, {count} left', { name: 'Atlas', count: 3 }), 'Hello Atlas, 3 left')
  assert.equal(formatMessage('Missing {value}', {}), 'Missing ')
  assert.equal(translate(EN, 'status.dsh.yes'), 'Callable')
  assert.equal(translate(ZH, 'app.title'), '技能图谱')
})
