import { useState } from 'react'
import type { FormEvent } from 'react'
import { CircleAlert, LoaderCircle, Save, UserRound } from 'lucide-react'
import type { Employee, EmployeeInput } from '../lib/types'

interface EmployeeFormProps {
  employee?: Employee
  departments: string[]
  busy: boolean
  onSave: (data: EmployeeInput) => Promise<void>
  onCancel: () => void
}

export function EmployeeForm({ employee, departments, busy, onSave, onCancel }: EmployeeFormProps) {
  const [error, setError] = useState('')
  const [today] = useState(() => new Date().toISOString().slice(0, 10))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setError('')
    const values = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      await onSave(values as unknown as EmployeeInput)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save employee.')
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="form-body">
        <div className="form-intro"><span className="form-intro-icon"><UserRound size={22} /></span><div><h3>{employee ? 'Employee information' : 'A new face on the team'}</h3><p>{employee ? `Employee #${String(employee.id).padStart(4, '0')}` : 'Personal and employment details'}</p></div></div>
        {error && <div className="error-banner" role="alert"><CircleAlert size={18} /><span>{error}</span></div>}
        <fieldset disabled={busy} className="form-grid">
          <legend className="sr-only">Employee information</legend>
          <label>First name<input name="first_name" autoComplete="given-name" defaultValue={employee?.first_name} required maxLength={80} placeholder="e.g. Alex" autoFocus /></label>
          <label>Last name<input name="last_name" autoComplete="family-name" defaultValue={employee?.last_name} required maxLength={80} placeholder="e.g. Morgan" /></label>
          <label className="full-width">Work email<input name="email" type="email" autoComplete="email" defaultValue={employee?.email} required maxLength={254} placeholder="alex@company.com" /></label>
          <label>Phone number <span className="optional">(optional)</span><input name="phone" type="tel" autoComplete="tel" defaultValue={employee?.phone} maxLength={30} placeholder="+1 415 555 0100" /></label>
          <label>Location<input name="location" defaultValue={employee?.location} required maxLength={120} placeholder="City, Country or Remote" /></label>
          <div className="form-section-title full-width">Employment details</div>
          <label>Job title<input name="job_title" defaultValue={employee?.job_title} required maxLength={120} placeholder="e.g. Product Designer" /></label>
          <label>Department<input name="department" list="department-options" defaultValue={employee?.department} required maxLength={80} placeholder="Select or enter a department" /><datalist id="department-options">{departments.map(department => <option key={department} value={department} />)}</datalist></label>
          <label>Employment type<select name="employment_type" defaultValue={employee?.employment_type || 'Full-time'}><option>Full-time</option><option>Part-time</option><option>Contract</option></select></label>
          <label>Status<select name="status" defaultValue={employee?.status || 'Active'}><option>Active</option><option>On leave</option><option>Inactive</option></select></label>
          <label>Start date<input name="start_date" type="date" defaultValue={employee?.start_date || today} required /></label>
          <label>Annual salary (USD)<input name="salary" type="number" inputMode="decimal" min="0" max="9999999999" step="0.01" defaultValue={employee?.salary} required placeholder="85000.00" /></label>
        </fieldset>
      </div>
      <footer className="dialog-footer"><button type="button" className="button secondary" onClick={onCancel} disabled={busy}>Cancel</button><button type="submit" className="button primary" disabled={busy}>{busy ? <LoaderCircle size={16} className="spin" /> : <Save size={16} />}{busy ? 'Saving...' : employee ? 'Save changes' : 'Add employee'}</button></footer>
    </form>
  )
}