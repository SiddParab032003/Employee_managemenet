export type EmploymentStatus = 'Active' | 'On leave' | 'Inactive'
export type SortOrder = 'name' | 'newest' | 'oldest'

export interface EmployeeInput {
  first_name: string
  last_name: string
  email: string
  phone: string
  job_title: string
  department: string
  location: string
  status: EmploymentStatus
  employment_type: 'Full-time' | 'Part-time' | 'Contract'
  start_date: string
  salary: string
}

export interface Employee extends EmployeeInput {
  id: number
}

export interface EmployeePage {
  items: Employee[]
  total: number
  page: number
  page_size: number
}

export interface EmployeeSummary {
  total: number
  active: number
  on_leave: number
  inactive: number
  departments: string[]
}

export interface EmployeeFilters {
  search: string
  department: string
  status: EmploymentStatus | ''
  sort: SortOrder
}