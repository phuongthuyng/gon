import { pageItems } from './misc'

describe('pageItems', () => {
  it('lists every page when there are few', () => {
    expect(pageItems(1, 5)).toEqual([1, 2, 3, 4, 5])
  })
  it('collapses the middle like the design (1 2 3 … 7)', () => {
    expect(pageItems(1, 9)).toEqual([1, 2, 3, '…', 9])
  })
  it('keeps neighbours of the current page', () => {
    expect(pageItems(5, 9)).toEqual([1, '…', 4, 5, 6, '…', 9])
  })
  it('handles the end', () => {
    expect(pageItems(9, 9)).toEqual([1, '…', 7, 8, 9])
  })
})
