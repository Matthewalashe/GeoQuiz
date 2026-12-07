import { useEffect, useState } from 'react'
import { checkDeveloperCode, cleanCode } from '../lib/developers.js'
import './developer.css'

/**
 * "Did a Wanda business developer bring you?" Filled in from their link; checked as it's typed.
 * Optional: a wrong or empty code never stops anyone publishing.
 */
export default function DeveloperCodeField({ value, onChange, inputClass = '' }) {
  const [checked, setChecked] = useState({ code: '', result: null })
  const code = cleanCode(value)
  useEffect(() => {
    if (code.length < 3) return undefined
    let live = true
    const t = setTimeout(() => checkDeveloperCode(code).then((result) => { if (live) setChecked({ code, result }) }), 400)
    return () => { live = false; clearTimeout(t) }
  }, [code])
  // null: nothing typed · 'checking' · { ok, name }
  const state = code.length < 3 ? null : checked.code === code ? checked.result : 'checking'
  return (
    <label className="dv-field">
      <span>Business developer code (optional)</span>
      <input className={inputClass} value={value || ''} maxLength={12} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="e.g. TOLU"
        onChange={(e) => onChange(cleanCode(e.target.value))} />
      <small className={state?.ok ? 'dv-ok' : state && state !== 'checking' ? 'dv-bad' : ''}>
        {state === 'checking' ? 'Checking the code…'
          : state?.ok ? `Brought by ${state.name}.`
          : state ? 'No business developer has that code. Check it, or leave it empty.'
          : 'If someone from Wanda helped you get here, enter their code.'}
      </small>
    </label>
  )
}
