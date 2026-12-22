import { describe, expect, it } from 'vitest'
import { rowsFromTable, toCsv } from './parse'

describe('rowsFromTable', () => {
  it('uses header names in any order', () => {
    expect(rowsFromTable([['Tiêu đề', 'Link', 'Alias'], ['Áo', 'shopee.vn/a', 'ao-dep'], ['', '', '']])).toEqual([{ url: 'shopee.vn/a', title: 'Áo', alias: 'ao-dep' }])
  })
  it('falls back to url, title, alias columns without a header', () => {
    expect(rowsFromTable([['https://a.com'], ['https://b.com', 'B']])).toEqual([
      { url: 'https://a.com', title: undefined, alias: undefined },
      { url: 'https://b.com', title: 'B', alias: undefined },
    ])
  })
})

describe('toCsv', () => {
  it('quotes cells and starts with a BOM', () => {
    expect(toCsv(['a', 'b'], [['x,y', 'say "hi"']])).toBe('\uFEFFa,b\r\n"x,y","say ""hi"""\r\n')
  })
})
