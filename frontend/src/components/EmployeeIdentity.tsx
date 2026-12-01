import type { Employee, EmploymentStatus } from '../lib/types'

export function Avatar({ employee, large = false }: { employee: Employee; large?: boolean }) {
  return (
    <span className={`avatar avatar-${employee.id % 6}${large ? ' avatar-large' : ''}`} aria-hidden="true">
      {employee.first_name.charAt(0)}{employee.last_name.charAt(0)}
    </span>
  )
}

export function StatusBadge({ status }: { status: EmploymentStatus }) {
  return <span className={`status status-${status.toLowerCase().replace(' ', '-')}`}><span />{status}</span>
}
