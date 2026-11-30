import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'

export interface UserRecord {
  phone: string
  address: string
  createdAt: string
}

/**
 * Tiny JSON-file store mapping phone number -> smart account address.
 * Testnet prototype storage only; swap for a real database before production.
 */
export class UserStore {
  private users: UserRecord[] | null = null

  constructor(private readonly filePath: string) {}

  private load(): UserRecord[] {
    if (this.users) return this.users
    if (!existsSync(this.filePath)) {
      this.users = []
      return this.users
    }
    try {
      const parsed = JSON.parse(readFileSync(this.filePath, 'utf8')) as { users?: UserRecord[] }
      this.users = Array.isArray(parsed.users) ? parsed.users : []
    } catch {
      this.users = []
    }
    return this.users
  }

  private persist(users: UserRecord[]): void {
    mkdirSync(path.dirname(this.filePath), { recursive: true })
    const tmp = `${this.filePath}.${process.pid}.tmp`
    writeFileSync(tmp, JSON.stringify({ users }, null, 2))
    renameSync(tmp, this.filePath)
  }

  getByPhone(phone: string): UserRecord | undefined {
    return this.load().find((user) => user.phone === phone)
  }

  getByAddress(address: string): UserRecord | undefined {
    const lower = address.toLowerCase()
    return this.load().find((user) => user.address.toLowerCase() === lower)
  }

  /** Creates the record. Returns the existing one when the phone is already registered. */
  create(phone: string, address: string): { user: UserRecord; created: boolean } {
    const users = this.load()
    const existing = users.find((user) => user.phone === phone)
    if (existing) return { user: existing, created: false }
    const user: UserRecord = { phone, address, createdAt: new Date().toISOString() }
    const next = [...users, user]
    this.persist(next)
    this.users = next
    return { user, created: true }
  }
}
