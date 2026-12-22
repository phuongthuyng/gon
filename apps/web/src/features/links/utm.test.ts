import { applyUtm } from './utm'

describe('applyUtm', () => {
  it('appends parameters and keeps the existing query', () => {
    expect(applyUtm('https://shop.vn/sale?x=1', { source: 'facebook', medium: 'cpc', campaign: 'tet 2027' })).toBe(
      'https://shop.vn/sale?x=1&utm_source=facebook&utm_medium=cpc&utm_campaign=tet+2027',
    )
  })
  it('replaces existing utm values and adds https://', () => {
    expect(applyUtm('shop.vn/?utm_source=old', { source: 'zalo' })).toBe('https://shop.vn/?utm_source=zalo')
  })
  it('does nothing without values', () => {
    expect(applyUtm('shop.vn', { source: ' ' })).toBe('shop.vn')
  })
})
