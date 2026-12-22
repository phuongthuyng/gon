import { X } from 'lucide-react'
import { useId, useState } from 'react'
import { cn } from '@/lib/utils'

/** Chips input: Enter or comma adds a tag, Backspace on an empty box removes the last one. Suggests existing tags. */
export function TagInput({ value, onChange, suggestions = [], placeholder, max = 5, id }: {
  value: string[]
  onChange: (tags: string[]) => void
  suggestions?: string[]
  placeholder?: string
  max?: number
  id?: string
}) {
  const [draft, setDraft] = useState('')
  const listId = useId()
  const add = (raw: string) => {
    const tag = raw.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 24)
    if (tag && !value.includes(tag) && value.length < max) onChange([...value, tag])
    setDraft('')
  }
  return (
    <div className="flex min-h-12 flex-wrap items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2.5 py-2 focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/15">
      {value.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-brand-subtle py-0.5 pr-1 pl-2.5 text-sm font-medium text-fg-brand">
          {tag}
          <button type="button" aria-label={`Xoá ${tag}`} className="rounded-full p-0.5 hover:bg-brand/15" onClick={() => onChange(value.filter((t) => t !== tag))}>
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        id={id}
        list={listId}
        value={draft}
        disabled={value.length >= max}
        placeholder={value.length ? '' : placeholder}
        className={cn('min-w-24 flex-1 bg-transparent text-[15px] outline-none placeholder:text-fg-tertiary disabled:hidden')}
        onChange={(e) => (e.target.value.endsWith(',') ? add(e.target.value.slice(0, -1)) : setDraft(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            add(draft)
          } else if (e.key === 'Backspace' && !draft && value.length) {
            onChange(value.slice(0, -1))
          }
        }}
        onBlur={() => draft && add(draft)}
      />
      <datalist id={listId}>
        {suggestions.filter((s) => !value.includes(s)).map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </div>
  )
}
