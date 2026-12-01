import { CircleAlert, LoaderCircle, Mail, Pencil, Trash2 } from 'lucide-react'
import { useEmployee } from '../lib/queries'
import type { Employee } from '../lib/types'
import { formatDate } from '../lib/format'
import { Avatar, StatusBadge } from './EmployeeIdentity'

interface EmployeeDetailsProps {
  id: number
  onEdit: (employee: Employee) => void
  onDelete: (employee: Employee) => void
}

export function EmployeeDetails({ id, onEdit, onDelete }: EmployeeDetailsProps) {
  const query = useEmployee(id)
  if (query.isPending) return <div className="dialog-loading" role="status"><LoaderCircle className="spin" />Loading employee...</div>
  if (query.isError) return <div className="form-body"><div className="error-banner" role="alert"><CircleAlert size={20} />{query.error.message}</div><button className="button secondary" onClick={() => query.refetch()}>Try again</button></div>
  const employee = query.data
  const details = [
    ['Employee ID', `EMP-${String(employee.id).padStart(4, '0')}`],
    ['Department', employee.department],
    ['Job title', employee.job_title],
    ['Employment type', employee.employment_type],
    ['Location', employee.location],
    ['Start date', formatDate(employee.start_date)],
    ['Phone', employee.phone || 'Not provided'],
    ['Annual salary', new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(employee.salary))],
  ]
  return <>
    <div className="profile-banner" />
    <div className="profile-body">
      <Avatar employee={employee} large />
      <div className="profile-heading"><div><h3>{employee.first_name} {employee.last_name}</h3><p>{employee.job_title}</p></div><StatusBadge status={employee.status} /></div>
      <a className="profile-email" href={`mailto:${employee.email}`}><Mail size={15} />{employee.email}</a>
      <dl className="detail-grid">{details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </div>
    <footer className="dialog-footer split-footer"><button className="button danger-quiet" onClick={() => onDelete(employee)}><Trash2 size={16} />Delete employee</button><button className="button primary" onClick={() => onEdit(employee)}><Pencil size={16} />Edit employee</button></footer>
  </>
}