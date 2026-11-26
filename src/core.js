export function createCompiler(isProxy) {
  if (typeof isProxy !== "function") throw new TypeError("Proxy guard required");
const reserved = new Set(['__proto__', 'constructor', 'prototype'])
const scalarTypes = new Set(['string', 'number', 'boolean', 'null'])

function isRecord(value) {
  if (value === null || typeof value !== 'object' || isProxy(value)) return false
  if (Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function validKey(key) {
  return typeof key === 'string' && key.length > 0 && key.length <= 128 && !reserved.has(key)
}

function matches(value, type) {
  if (type === 'null') return value === null
  if (type === 'number') return Number.isFinite(value)
  return typeof value === type
}

function ownData(record, key) {
  const property = Object.getOwnPropertyDescriptor(record, key)
  if (!property?.enumerable || !Object.hasOwn(property, 'value')) {
    throw new TypeError('Expected own enumerable data rule')
  }
  return property.value
}

return function compileProjection(fields) {
  if (!isRecord(fields)) throw new TypeError('Expected an object of field rules')
  const names = Object.keys(fields)
  if (names.length < 1 || names.length > 64) {
    throw new RangeError('Expected 1 to 64 field rules')
  }

  const rules = names.map(name => {
    const rule = ownData(fields, name)
    if (!validKey(name) || !isRecord(rule)) throw new TypeError('Invalid field rule')
    const path = ownData(rule, 'path')
    const type = ownData(rule, 'type')
    if (isProxy(path) || !Array.isArray(path) || Object.getPrototypeOf(path) !== Array.prototype || path.length < 1 || path.length > 8 || !scalarTypes.has(type)) {
      throw new TypeError('Expected a path of 1 to 8 keys and a scalar type')
    }
    const keys = []
    for (let i = 0; i < path.length; i++) keys.push(ownData(path, String(i)))
    if (!keys.every(validKey)) throw new TypeError('Invalid path key')
    return { name, keys, type }
  })

  return function project(input) {
    const output = {}
    for (const { name, keys, type } of rules) {
      let value = input
      for (const key of keys) {
        const property = isRecord(value) && Object.getOwnPropertyDescriptor(value, key)
        if (!property?.enumerable || !Object.hasOwn(property, 'value')) {
          throw new TypeError(`Missing own data field at ${JSON.stringify(keys)}`)
        }
        value = property.value
      }
      if (!matches(value, type)) {
        throw new TypeError(`Expected ${type} at ${JSON.stringify(keys)}`)
      }
      Object.defineProperty(output, name, {
        value, enumerable: true, writable: true, configurable: true
      })
    }
    return output
  }
}

}
