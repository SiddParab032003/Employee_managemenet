import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { employeeApi } from './api'
import type { EmployeeFilters, EmployeeInput } from './types'

export function useEmployees(filters: EmployeeFilters, page: number, pageSize: number) {
  return useQuery({
    queryKey: ['employees', filters, page, pageSize],
    queryFn: ({ signal }) => employeeApi.list(filters, page, pageSize, signal),
    placeholderData: keepPreviousData,
  })
}

export function useEmployeeSummary() {
  return useQuery({
    queryKey: ['summary'],
    queryFn: ({ signal }) => employeeApi.summary(signal),
  })
}

export function useEmployee(id: number) {
  return useQuery({
    queryKey: ['employee', id],
    queryFn: ({ signal }) => employeeApi.get(id, signal),
  })
}

export function useEmployeeActions() {
  const client = useQueryClient()
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['employees'] }),
      client.invalidateQueries({ queryKey: ['summary'] }),
      client.invalidateQueries({ queryKey: ['employee'] }),
    ])
  }
  const save = useMutation({
    mutationFn: ({ id, data }: { id?: number; data: EmployeeInput }) =>
      id ? employeeApi.update(id, data) : employeeApi.create(data),
    onSuccess: refresh,
  })
  const remove = useMutation({ mutationFn: employeeApi.delete, onSuccess: refresh })
  return { save, remove }
}