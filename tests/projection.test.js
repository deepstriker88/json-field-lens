import assert from 'node:assert/strict'
import test from 'node:test'
import { compileProjection } from '../src/index.js'

const config = {
  trackingId: { path: ['id'], type: 'string' },
  destination: { path: ['delivery', 'city'], type: 'string' },
  dispatch: { path: ['flags', 'dispatch.enabled'], type: 'boolean' }
}

function handwritten(input) {
  const { id, delivery, flags } = input ?? {}
  if (typeof id !== 'string') throw new TypeError('Invalid id')
  if (typeof delivery?.city !== 'string') throw new TypeError('Invalid city')
  if (typeof flags?.['dispatch.enabled'] !== 'boolean') throw new TypeError('Invalid dispatch')
  return { trackingId: id, destination: delivery.city, dispatch: flags['dispatch.enabled'] }
}

test('equivalent outcomes on ten delivery fixtures', () => {
  const project = compileProjection(config)
  const input = {
    id: 'A42',
    delivery: { city: 'Busan', street: 'Private' },
    flags: { 'dispatch.enabled': false, internal: true },
    private: 'omit'
  }
  const accepted = [
    input,
    { ...input, id: '', flags: { 'dispatch.enabled': true } },
    { ...input, delivery: { city: 'Seoul' } }
  ]
  for (const record of accepted) {
    const before = JSON.stringify(record)
    assert.deepEqual(project(record), handwritten(record))
    assert.equal(JSON.stringify(record), before)
  }
  const rejected = [
    null, {}, { ...input, id: 42 }, { ...input, delivery: [] },
    { ...input, delivery: { city: null } }, { ...input, flags: {} },
    { ...input, flags: { 'dispatch.enabled': 'false' } }
  ]
  for (const record of rejected) {
    assert.throws(() => handwritten(record), TypeError)
    assert.throws(() => project(record), TypeError)
  }
})

test('a field move changes one JSON rule and preserves validation', () => {
  const rules = JSON.parse(JSON.stringify(config))
  rules.destination.path = ['shipping', 'label']
  const project = compileProjection(rules)
  rules.destination.path[0] = 'changed'
  const input = { id: 'A42', shipping: { label: 'Busan' }, flags: { 'dispatch.enabled': false } }
  assert.deepEqual(project(input), { trackingId: 'A42', destination: 'Busan', dispatch: false })
  assert.throws(() => project({ ...input, shipping: { label: 42 } }), /Expected string/)
})

test('supports null and finite numbers', () => {
  const project = compileProjection({
    count: { path: ['count'], type: 'number' },
    note: { path: ['note'], type: 'null' }
  })
  assert.deepEqual(project({ count: 0, note: null }), { count: 0, note: null })
  assert.throws(() => project({ count: Infinity, note: null }), /Expected number/)
  assert.throws(() => project({ count: 1, note: '' }), /Expected null/)
})

test('ignores unselected keys and rejects reserved rules and inherited fields', () => {
  const project = compileProjection({ label: { path: ['label'], type: 'string' } })
  assert.deepEqual(project(JSON.parse('{"label":"value","constructor":"omitted"}')), { label: 'value' })
  for (const key of ['__proto__', 'constructor', 'prototype']) {
    const rule = { path: ['label'], type: 'string' }
    assert.throws(() => compileProjection({ [key]: rule }), TypeError)
    assert.throws(() => compileProjection({ label: { ...rule, path: [key] } }), TypeError)
  }
  assert.throws(() => project(Object.create({ label: 'inherited' })), /Missing own/)
})

test('selected accessors and proxies are rejected without calling them', () => {
  const project = compileProjection({ label: { path: ['label'], type: 'string' } })
  const accessor = { get label() { assert.fail('getter called') } }
  const proxy = new Proxy({}, { getPrototypeOf() { assert.fail('trap called') } })
  assert.throws(() => project(accessor), /Missing own/)
  assert.throws(() => project(proxy), /Missing own/)
})

test('rejects invalid maps and enforces rule, depth and key limits', () => {
  const rule = { path: ['x'], type: 'string' }
  assert.throws(() => compileProjection({}), RangeError)
  assert.throws(() => compileProjection(Object.fromEntries(
    Array.from({ length: 65 }, (_, index) => ['field' + index, rule])
  )), RangeError)
  for (const bad of [
    { ...rule, path: ['x'.repeat(129)] },
    { ...rule, path: Array(9).fill('x') },
    { ...rule, path: [] },
    { ...rule, path: Array(1) },
    { ...rule, type: 'object' }
  ]) {
    assert.throws(() => compileProjection({ field: bad }), TypeError)
  }
})

test('rule compilation rejects accessors without executing them', () => {
  const trap = () => assert.fail('rule accessor executed')
  const good = { path: ['x'], type: 'string' }
  const getterPath = ['x']
  Object.defineProperty(getterPath, '0', { get: trap, enumerable: true })
  for (const rules of [
    Object.defineProperty({}, 'x', { get: trap, enumerable: true }),
    { x: Object.defineProperty({ type: 'string' }, 'path', { get: trap, enumerable: true }) },
    { x: Object.defineProperty({ path: ['x'] }, 'type', { get: trap, enumerable: true }) },
    { x: { ...good, path: getterPath } },
    { x: { ...good, path: new Proxy(['x'], { get: trap, getPrototypeOf: trap }) } },
    { x: new Proxy(good, { getPrototypeOf: trap }) }
  ]) assert.throws(() => compileProjection(rules), TypeError)
})

test('null-prototype data maps work; inherited and nonenumerable rules do not', () => {
  const rules = Object.create(null)
  rules.result = Object.assign(Object.create(null), { path: ['x'], type: 'string' })
  assert.deepEqual(compileProjection(rules)({ x: 'ok' }), { result: 'ok' })
  assert.throws(() => compileProjection({ x: Object.defineProperty({ path: ['x'] }, 'type', { value: 'string' }) }), TypeError)
  assert.throws(() => compileProjection({ x: { path: Array(1), type: 'string' } }), TypeError)
})
