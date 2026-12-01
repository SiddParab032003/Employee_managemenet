import { useEffect, useState } from 'react'
import {
  ArrowDownToLine, ArrowUpRight, Building2, ChevronDown, ChevronLeft,
  ChevronRight, CircleAlert, CircleCheck, Coffee, LayoutGrid, LoaderCircle,
  MapPin, Pencil, Plus, RefreshCw, Search, Shapes, SlidersHorizontal, Trash2,
  UserRoundCheck, UserRoundMinus, Users, X,
} from 'lucide-react'
import { Dialog } from '../components/Dialog'
import { EmployeeDetails } from '../components/EmployeeDetails'
import { EmployeeForm } from '../components/EmployeeForm'
import { Avatar, StatusBadge } from '../components/EmployeeIdentity'
import { exportEmployees } from '../lib/api'
import { formatDate } from '../lib/format'
import { useEmployeeActions, useEmployees, useEmployeeSummary } from '../lib/queries'
import type { Employee, EmployeeFilters, EmployeeInput, EmploymentStatus, SortOrder } from '../lib/types'

type Modal = { kind: 'create' } | { kind: 'edit'; employee: Employee }
  | { kind: 'details'; id: number } | { kind: 'delete'; employee: Employee } | null

export default function EmployeeDirectory() {
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [department, setDepartment] = useState('')
  const [status, setStatus] = useState<EmploymentStatus | ''>('')
  const [sort, setSort] = useState<SortOrder>('name')
  const [requestedPage, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [modal, setModal] = useState<Modal>(null)
  const [exporting, setExporting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [notice, setNotice] = useState<{ message: string; error?: boolean } | null>(null)
  const filters: EmployeeFilters = { search: debouncedSearch, department, status, sort }
  const employees = useEmployees(filters, requestedPage, pageSize)
  const summary = useEmployeeSummary()
  const { save, remove } = useEmployeeActions()
  const busy = save.isPending || remove.isPending
  const total = employees.data?.total || 0
  const page = employees.data?.page ?? requestedPage
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const hasFilters = Boolean(search || department || status)

  useEffect(() => {
    const timer = window.setTimeout(() => { setDebouncedSearch(search); setPage(1) }, 300)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 5000)
    return () => window.clearTimeout(timer)
  }, [notice])

  function chooseStatus(value: EmploymentStatus | '') {
    setStatus(value)
    setPage(1)
  }

  function clearFilters() {
    setSearch('')
    setDebouncedSearch('')
    setDepartment('')
    setStatus('')
    setPage(1)
  }

  function askDelete(employee: Employee) {
    setDeleteError('')
    setModal({ kind: 'delete', employee })
  }

  async function saveEmployee(data: EmployeeInput) {
    const id = modal?.kind === 'edit' ? modal.employee.id : undefined
    const employee = await save.mutateAsync({ id, data })
    setModal(null)
    setNotice({ message: `${employee.first_name} ${employee.last_name} ${id ? 'updated' : 'added'} successfully.` })
  }

  async function deleteEmployee() {
    if (modal?.kind !== 'delete' || busy) return
    setDeleteError('')
    try {
      await remove.mutateAsync(modal.employee.id)
      setNotice({ message: `${modal.employee.first_name} ${modal.employee.last_name} has been deleted.` })
      setModal(null)
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : 'Unable to delete employee.')
    }
  }

  async function download() {
    setExporting(true)
    try {
      await exportEmployees(filters)
      setNotice({ message: 'Employee export downloaded.' })
    } catch (cause) {
      setNotice({ message: cause instanceof Error ? cause.message : 'Export failed.', error: true })
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">Skip to employees</a>
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="Folks home"><span className="brand-mark"><Shapes size={23} strokeWidth={2} /></span>folks<span className="brand-dot">.</span></a>
        <div className="workspace-switch"><span className="workspace-icon"><Building2 size={19} /></span><div><strong>My workspace</strong><span>People & culture</span></div></div>
        <nav aria-label="Employee views">
          <p className="nav-label">WORKSPACE</p>
          <button className={`nav-item ${status === '' ? 'selected' : ''}`} onClick={() => chooseStatus('')}><Users size={18} />Employees<span className="nav-count">{summary.data?.total ?? '-'}</span></button>
          <p className="nav-label quick-label">QUICK VIEWS</p>
          <div className="quick-views">
            <button className={`nav-item ${status === 'Active' ? 'selected' : ''}`} onClick={() => chooseStatus('Active')}><span className="nav-status-dot green" />Active employees<span className="nav-count">{summary.data?.active ?? '-'}</span></button>
            <button className={`nav-item ${status === 'On leave' ? 'selected' : ''}`} onClick={() => chooseStatus('On leave')}><span className="nav-status-dot amber" />On leave<span className="nav-count">{summary.data?.on_leave ?? '-'}</span></button>
            <button className={`nav-item ${status === 'Inactive' ? 'selected' : ''}`} onClick={() => chooseStatus('Inactive')}><span className="nav-status-dot gray" />Inactive<span className="nav-count">{summary.data?.inactive ?? '-'}</span></button>
          </div>
        </nav>
        <div className="sidebar-bottom"><div className="workspace-photo"><img src="/workspace.jpg" alt="A bright shared office with communal work tables and plants" /><span>Room to do great things.</span></div><div className="workspace-footer"><span className="workspace-icon small"><Shapes size={17} /></span><span>Folks workspace<small>Employee management</small></span><span className="workspace-version">v1.0</span></div></div>
      </aside>

      <div className="main-shell">
        <header className="topbar"><div className="breadcrumb"><Building2 size={16} /><span>Workspace</span><ChevronRight size={14} /><strong>Employees</strong></div><div className="connection"><span className={employees.isError || summary.isError ? 'connection-dot disconnected' : employees.isPending || summary.isPending ? 'connection-dot connecting' : 'connection-dot'} /><span role="status">{employees.isError || summary.isError ? 'Not connected' : employees.isPending || summary.isPending ? 'Connecting' : 'Connected'}</span><span className="topbar-divider" /><span className="operations-icon"><Users size={18} /></span><span className="operations-label">People operations</span></div></header>
        <main id="main">
          <section className="page-heading"><div><div className="eyebrow">PEOPLE & CULTURE</div><h1>Employees <span className="heading-count">{summary.data?.total ?? '-'}</span></h1><p>A great team starts with great people.</p></div><div className="heading-actions"><button className="button secondary" onClick={download} disabled={exporting || employees.isError || employees.isPending}>{exporting ? <LoaderCircle size={16} className="spin" /> : <ArrowDownToLine size={16} />}{exporting ? 'Exporting...' : 'Export'}</button><button className="button primary" onClick={() => setModal({ kind: 'create' })}><Plus size={18} />Add employee</button></div></section>

          <section className="metrics" aria-label="Employee summary">
            <div className="metric"><div className="metric-top"><span>Total employees</span><span className="metric-icon mint"><Users size={19} /></span></div><div className="metric-value">{summary.data?.total ?? <span className="metric-placeholder">--</span>}<span className="metric-tag">All people</span></div><p>Across your organization</p></div>
            <div className="metric"><div className="metric-top"><span>Active employees</span><span className="metric-icon blue"><UserRoundCheck size={19} /></span></div><div className="metric-value">{summary.data?.active ?? <span className="metric-placeholder">--</span>}<span className="metric-mini"><span className="nav-status-dot green" />Active</span></div><p>Making things happen</p></div>
            <div className="metric"><div className="metric-top"><span>Departments</span><span className="metric-icon rose"><Building2 size={19} /></span></div><div className="metric-value">{summary.data?.departments.length ?? <span className="metric-placeholder">--</span>}<LayoutGrid size={18} className="metric-decoration" /></div><p>Different talents, one team</p></div>
            <div className="metric"><div className="metric-top"><span>On leave</span><span className="metric-icon peach"><Coffee size={19} /></span></div><div className="metric-value">{summary.data?.on_leave ?? <span className="metric-placeholder">--</span>}<span className="metric-mini muted">Taking a moment</span></div><p>A little time to recharge</p></div>
          </section>

          {summary.isError && <div className="error-banner summary-error" role="alert"><CircleAlert size={17} /><span>Summary unavailable.</span><button onClick={() => summary.refetch()}>Retry</button></div>}

          <section className="directory" aria-label="Employee directory">
            <div className="directory-tabs" role="group" aria-label="Employment status">
              {(['', 'Active', 'On leave', 'Inactive'] as const).map(value => <button key={value} aria-pressed={status === value} className={`directory-tab ${status === value ? 'current' : ''}`} onClick={() => chooseStatus(value)}>{value || 'All employees'}<span>{value === '' ? summary.data?.total ?? '-' : value === 'Active' ? summary.data?.active ?? '-' : value === 'On leave' ? summary.data?.on_leave ?? '-' : summary.data?.inactive ?? '-'}</span></button>)}
            </div>
            <div className="directory-toolbar">
              <div className="search-field"><Search size={18} /><input aria-label="Search employees" placeholder="Search name, email or role..." value={search} maxLength={150} onChange={event => setSearch(event.target.value)} />{search && <button className="search-clear" aria-label="Clear search" onClick={() => setSearch('')}><X size={15} /></button>}</div>
              <div className="filter-controls"><label className="select-control"><SlidersHorizontal size={15} /><span className="sr-only">Department</span><select aria-label="Department" value={department} onChange={event => { setDepartment(event.target.value); setPage(1) }}><option value="">All departments</option>{summary.data?.departments.map(value => <option key={value}>{value}</option>)}</select><ChevronDown size={14} /></label><label className="select-control sort-control"><span className="sort-label">Sort:</span><select aria-label="Sort employees" value={sort} onChange={event => { setSort(event.target.value as SortOrder); setPage(1) }}><option value="name">Name A-Z</option><option value="newest">Newest joined</option><option value="oldest">Oldest joined</option></select><ChevronDown size={14} /></label><button className="icon-button refresh-button" title="Refresh employees" aria-label="Refresh employees" disabled={employees.isFetching || summary.isFetching} onClick={() => { void employees.refetch(); void summary.refetch() }}><RefreshCw size={17} className={employees.isFetching ? 'spin' : ''} /></button></div>
            </div>
            {hasFilters && <div className="filter-summary"><span>{total} {total === 1 ? 'employee' : 'employees'} found{department ? ` in ${department}` : ''}</span><button onClick={clearFilters}><X size={13} />Clear filters</button></div>}

            {employees.isError ? <div className="empty-state" role="alert"><span className="empty-icon error"><CircleAlert size={28} /></span><h2>We couldn't load your team</h2><p>{employees.error.message}</p><button className="button secondary" onClick={() => employees.refetch()}><RefreshCw size={16} />Try again</button></div> : employees.isPending ? <div className="table-loading" role="status"><div className="skeleton skeleton-head" />{Array.from({ length: 6 }, (_, index) => <div className="skeleton-row" key={index}><span className="skeleton skeleton-avatar" /><span className="skeleton" /><span className="skeleton" /><span className="skeleton" /></div>)}<span className="sr-only">Loading employees...</span></div> : total === 0 ? <div className="empty-state"><span className="empty-icon"><Users size={29} /></span><h2>{hasFilters ? 'No matching people' : 'Your next chapter starts here'}</h2><p>{hasFilters ? 'Try another name, role or department.' : 'No employees have been added yet.'}</p><button className="button primary" onClick={hasFilters ? clearFilters : () => setModal({ kind: 'create' })}>{hasFilters ? <X size={16} /> : <Plus size={16} />}{hasFilters ? 'Clear filters' : 'Add first employee'}</button></div> : <>
              <div className={`table-scroll ${employees.isPlaceholderData ? 'updating' : ''}`} aria-busy={employees.isFetching}><table><caption className="sr-only">Employee directory with name, role, status, location, start date and actions</caption><thead><tr><th scope="col">EMPLOYEE</th><th scope="col">ROLE & DEPARTMENT</th><th scope="col">STATUS</th><th scope="col">LOCATION</th><th scope="col">DATE JOINED</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead><tbody>{employees.data.items.map((employee, index) => <tr key={employee.id} style={{ animationDelay: `${Math.min(index, 9) * 25}ms` }}><td><button className="employee-name-button" onClick={() => setModal({ kind: 'details', id: employee.id })}><Avatar employee={employee} /><span className="employee-identity"><strong>{employee.first_name} {employee.last_name}</strong><span>{employee.email}</span></span></button></td><td><span className="cell-title">{employee.job_title}</span><span className="department-name">{employee.department}</span></td><td><StatusBadge status={employee.status} /></td><td><span className="location-cell"><MapPin size={13} />{employee.location}</span></td><td className="date-cell">{formatDate(employee.start_date)}</td><td><div className="row-actions"><button className="icon-button" aria-label={`Edit ${employee.first_name} ${employee.last_name}`} title="Edit employee" onClick={() => setModal({ kind: 'edit', employee })}><Pencil size={15} /></button><button className="icon-button delete-icon" aria-label={`Delete ${employee.first_name} ${employee.last_name}`} title="Delete employee" onClick={() => askDelete(employee)}><Trash2 size={15} /></button></div></td></tr>)}</tbody></table></div>
              <footer className="table-footer"><div className="results-count">Showing <strong>{(page - 1) * pageSize + 1}-{Math.min(page * pageSize, total)}</strong> of <strong>{total}</strong> employees</div><div className="pagination"><label>Rows per page<select aria-label="Rows per page" value={pageSize} onChange={event => { setPageSize(Number(event.target.value)); setPage(1) }}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option></select></label><span className="pagination-divider" /><button className="icon-button" aria-label="Previous page" title="Previous page" disabled={page === 1 || employees.isPlaceholderData} onClick={() => setPage(page - 1)}><ChevronLeft size={17} /></button><span className="page-indicator">{page} <span>of {pages}</span></span><button className="icon-button" aria-label="Next page" title="Next page" disabled={page >= pages || employees.isPlaceholderData} onClick={() => setPage(page + 1)}><ChevronRight size={17} /></button></div></footer>
            </>}
          </section>
          <footer className="page-footer"><span><span className="footer-spark"><Shapes size={13} /></span>People first. Always.</span><span>Folks <span className="footer-separator">/</span> Your people, connected <ArrowUpRight size={12} /></span></footer>
        </main>
      </div>

      {notice && <div className={`toast ${notice.error ? 'toast-error' : ''}`} role={notice.error ? 'alert' : 'status'}>{notice.error ? <CircleAlert size={19} /> : <CircleCheck size={19} />}<span>{notice.message}</span><button aria-label="Dismiss notification" onClick={() => setNotice(null)}><X size={16} /></button></div>}

      {modal && <Dialog key={modal.kind} title={modal.kind === 'create' ? 'Add employee' : modal.kind === 'edit' ? 'Edit employee' : modal.kind === 'details' ? 'Employee profile' : 'Delete employee'} onClose={() => { if (!busy) setModal(null) }} busy={busy} compact={modal.kind === 'delete'}>
        {(modal.kind === 'create' || modal.kind === 'edit') && <EmployeeForm employee={modal.kind === 'edit' ? modal.employee : undefined} departments={summary.data?.departments || []} busy={save.isPending} onSave={saveEmployee} onCancel={() => setModal(null)} />}
        {modal.kind === 'details' && <EmployeeDetails id={modal.id} onEdit={employee => setModal({ kind: 'edit', employee })} onDelete={askDelete} />}
        {modal.kind === 'delete' && <><div className="delete-body"><span className="delete-symbol"><UserRoundMinus size={27} /></span><h3>Remove {modal.employee.first_name} {modal.employee.last_name}?</h3><p>Their employee record will be permanently deleted. This action cannot be undone.</p>{deleteError && <div className="error-banner" role="alert"><CircleAlert size={17} />{deleteError}</div>}</div><footer className="dialog-footer"><button className="button secondary" disabled={busy} onClick={() => setModal(null)}>Keep employee</button><button className="button danger" disabled={busy} onClick={deleteEmployee}>{busy ? <LoaderCircle size={16} className="spin" /> : <Trash2 size={16} />}{busy ? 'Deleting...' : 'Delete employee'}</button></footer></>}
      </Dialog>}
    </div>
  )
}