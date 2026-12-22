import { render, screen } from '@testing-library/react'
import { MemoryRouter, Link } from 'react-router'
import { Button } from './button'

describe('Button', () => {
  it('renders as a child link with asChild', () => {
    render(
      <MemoryRouter>
        <Button asChild>
          <Link to="/register">Đăng ký</Link>
        </Button>
      </MemoryRouter>,
    )
    const link = screen.getByRole('link', { name: 'Đăng ký' })
    expect(link).toHaveAttribute('href', '/register')
    expect(link.className).toContain('bg-brand')
  })

  it('is disabled while loading', () => {
    render(<Button loading>Lưu</Button>)
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled()
  })
})
