'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronDown } from 'lucide-react'
import { colleges } from '@/lib/colleges'
import { schoolName, type Responses } from '@/lib/hackathon-application'

type School = Pick<Responses, 'school' | 'schoolOther'>

export function SchoolPicker({ responses, onChange }: { responses: Responses; onChange: (school: School) => void }) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const activeOption = useRef<HTMLLIElement>(null)
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)

  const value = schoolName(responses)
  const query = value.trim().toLowerCase().replace(/^ut\s+/, 'the university of texas at ')
  const suggestions = [...colleges.filter(name => name.toLowerCase().includes(query)).slice(0, 8), 'Other']

  useEffect(() => {
    if (open) activeOption.current?.scrollIntoView?.({ block: 'nearest' })
  }, [open, activeIndex])

  function close() {
    setOpen(false)
    setActiveIndex(-1)
  }

  function change(value: string) {
    const exact = colleges.find(name => name.toLowerCase() === value.toLowerCase())
    onChange(exact ? { school: exact, schoolOther: '' } : { school: value ? 'Other' : '', schoolOther: value })
    setActiveIndex(-1)
    setOpen(true)
  }

  function select(option: string) {
    onChange(option === 'Other'
      ? { school: 'Other', schoolOther: responses.schoolOther }
      : { school: option, schoolOther: '' })
    inputRef.current?.focus()
    close()
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault()
        const count = suggestions.length
        setOpen(true)
        setActiveIndex(index => event.key === 'ArrowDown'
          ? (index + 1) % count
          : index <= 0 ? count - 1 : index - 1)
        break
      }
      case 'Enter':
        if (open) {
          event.preventDefault()
          if (activeIndex >= 0) select(suggestions[activeIndex])
          else close()
        }
        break
      case 'Escape':
        if (open) {
          event.preventDefault()
          close()
        }
        break
    }
  }

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm">School</label>
      <div className="relative">
        <input ref={inputRef} id={id} type="text" role="combobox" autoComplete="off"
          aria-autocomplete="list" aria-expanded={open} aria-controls={open ? `${id}-schools` : undefined}
          aria-activedescendant={open && activeIndex >= 0 ? `${id}-school-${activeIndex}` : undefined}
          aria-describedby={`${id}-hint`} className="pr-10"
          placeholder={responses.school === 'Other' ? 'Enter your school name' : 'Search for your school'}
          required maxLength={200} value={value} onChange={event => change(event.target.value)}
          onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={close} onKeyDown={handleKey} />
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        {open && (
          <ul id={`${id}-schools`} role="listbox" aria-label="School suggestions"
            className="absolute inset-x-0 top-full z-10 mt-1 max-h-60 overflow-auto rounded-md border border-border bg-card py-1 shadow-lg">
            {suggestions.map((option, index) => (
              <li key={option} ref={index === activeIndex ? activeOption : undefined} id={`${id}-school-${index}`}
                role="option" aria-selected={index === activeIndex}
                className={`cursor-pointer px-3 py-2 text-sm hover:bg-secondary ${index === activeIndex ? 'bg-secondary' : ''}`}
                onPointerDown={event => event.preventDefault()} onClick={() => select(option)}>
                {option}
              </li>
            ))}
          </ul>
        )}
      </div>
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">If your school isn’t listed, type its full name here.</p>
    </div>
  )
}
