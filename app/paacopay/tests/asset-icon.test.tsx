// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AssetIcon, hasTokenIcon } from '../src/components/ui/AssetIcon'
import { TokenPicker, type PickerOption } from '../src/components/ui/TokenPicker'

describe('AssetIcon', () => {
  it('knows which tokens have a real logo', () => {
    expect(hasTokenIcon('USDC')).toBe(true)
    expect(hasTokenIcon('EURC')).toBe(true)
    expect(hasTokenIcon('XYZ')).toBe(false)
    expect(hasTokenIcon(undefined)).toBe(false)
  })

  it('draws the token logo as an svg, plus a network badge when given one', () => {
    const plain = render(<AssetIcon token="USDC" />)
    expect(plain.container.querySelectorAll('svg')).toHaveLength(1)
    const badged = render(<AssetIcon token="USDC" network="Base_Sepolia" />)
    expect(badged.container.querySelectorAll('svg')).toHaveLength(2)
  })

  it('renders nothing for an unknown token', () => {
    expect(render(<AssetIcon token="XYZ" />).container.querySelector('svg')).toBeNull()
  })
})

describe('TokenPicker', () => {
  const usdc: PickerOption = { id: 'USDC', label: 'USDC', sublabel: 'Arc Testnet', color: '#2775ca', token: 'USDC', network: 'Arc_Testnet' }
  it('shows the real logo instead of an initial letter', () => {
    const { container, queryByText } = render(<TokenPicker value={usdc} options={[usdc]} ariaLabel="Token" />)
    expect(container.querySelectorAll('svg').length).toBeGreaterThanOrEqual(2)
    expect(queryByText('U', { selector: 'span[aria-hidden]' })).toBeNull()
  })
  it('falls back to a colored initial for tokens without a logo', () => {
    const other: PickerOption = { id: 'ABC', label: 'ABC', color: '#123456' }
    const { getByText } = render(<TokenPicker value={other} options={[other]} ariaLabel="Token" />)
    expect(getByText('A')).toBeTruthy()
  })
})
