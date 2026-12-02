/** Splits an address so the start and end can be shown bright and the middle muted. */
export function splitAddress(address: string, head = 6, tail = 4): { head: string; middle: string; tail: string } {
  if (address.length <= head + tail) return { head: address, middle: '', tail: '' }
  return { head: address.slice(0, head), middle: address.slice(head, address.length - tail), tail: address.slice(address.length - tail) }
}
