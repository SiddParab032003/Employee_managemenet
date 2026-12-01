import type { Employee, EmployeeFilters, EmployeeInput, EmployeePage, EmployeeSummary } from './types'

const baseUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

async function request<Result>(path: string, options: RequestInit = {}): Promise<Result> {
  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new Error('Cannot reach the server. Check your connection and try again.')
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const detail: unknown = body?.detail
    const message = typeof detail === 'string'
      ? detail
      : Array.isArray(detail)
        ? detail.map((issue: { loc?: string[]; msg?: string }) =>
          `${issue.loc?.slice(1).join('.') || 'Employee'}: ${issue.msg || 'Invalid value'}`,
        ).join('. ')
        : 'Something went wrong. Please try again.'
    throw new Error(message)
  }
  if (response.status === 204) return undefined as Result
  return response.json() as Promise<Result>
}

export const employeeApi = {
  list(filters: EmployeeFilters, page: number, pageSize: number, signal?: AbortSignal) {
    const params = new URLSearchParams({
      page: String(page), page_size: String(pageSize), sort: filters.sort,
    })
    if (filters.search) params.set('search', filters.search)
    if (filters.department) params.set('department', filters.department)
    if (filters.status) params.set('status', filters.status)
    return request<EmployeePage>(`/employees?${params}`, { signal })
  },
  get(id: number, signal?: AbortSignal) {
    return request<Employee>(`/employees/${id}`, { signal })
  },
  summary(signal?: AbortSignal) {
    return request<EmployeeSummary>('/employees/summary', { signal })
  },
  create(data: EmployeeInput) {
    return request<Employee>('/employees', { method: 'POST', body: JSON.stringify(data) })
  },
  update(id: number, data: EmployeeInput) {
    return request<Employee>(`/employees/${id}`, { method: 'PATCH', body: JSON.stringify(data) })
  },
  delete(id: number) {
    return request<void>(`/employees/${id}`, { method: 'DELETE' })
  },
}

export async function exportEmployees(filters: EmployeeFilters) {
  const firstPage = await employeeApi.list(filters, 1, 100)
  const employees = [...firstPage.items]
  for (let page = 2; page <= Math.ceil(firstPage.total / 100); page += 1) {
    employees.push(...(await employeeApi.list(filters, page, 100)).items)
  }
  const keys: (keyof Employee)[] = [
    'id', 'first_name', 'last_name', 'email', 'phone', 'job_title', 'department',
    'location', 'status', 'employment_type', 'start_date', 'salary',
  ]
  const escapeCell = (value: string | number) => {
    const text = String(value)
    const safeText = /^[\s]*[=+\-@\t\r]/.test(text) ? `'${text}` : text
    return `"${safeText.replace(/"/g, '""')}"`
  }
  const csv = [keys.join(','), ...employees.map(employee =>
    keys.map(key => escapeCell(employee[key])).join(','),
  )].join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `employees-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}