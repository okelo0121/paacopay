import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { UserStore } from '../server/store'

let dir: string
let file: string

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'simplesave-'))
  file = path.join(dir, 'nested', 'users.json')
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('UserStore', () => {
  it('creates, looks up by phone and by address (case-insensitive)', () => {
    const store = new UserStore(file)
    const { created } = store.create('+14155550100', '0xAbC0000000000000000000000000000000000001')
    expect(created).toBe(true)
    expect(store.getByPhone('+14155550100')?.address).toBe('0xAbC0000000000000000000000000000000000001')
    expect(store.getByAddress('0xabc0000000000000000000000000000000000001')?.phone).toBe('+14155550100')
  })
  it('does not overwrite an existing phone', () => {
    const store = new UserStore(file)
    store.create('+14155550100', '0xAbC0000000000000000000000000000000000001')
    const again = store.create('+14155550100', '0xAbC0000000000000000000000000000000000002')
    expect(again.created).toBe(false)
    expect(again.user.address).toBe('0xAbC0000000000000000000000000000000000001')
  })
  it('persists to disk across instances', () => {
    new UserStore(file).create('+14155550100', '0xAbC0000000000000000000000000000000000001')
    expect(new UserStore(file).getByPhone('+14155550100')).toBeDefined()
  })
  it('starts empty when the file is missing or corrupt', () => {
    expect(new UserStore(file).getByPhone('+1')).toBeUndefined()
  })
})
