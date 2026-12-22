import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Payment, PlanPrice } from '@/lib/types'

export const usePlans = () => useQuery({ queryKey: ['billing', 'plans'], queryFn: () => api<PlanPrice[]>('/billing/plans', { auth: false }) })
export const usePayments = () => useQuery({ queryKey: ['billing', 'payments'], queryFn: () => api<Payment[]>('/billing/payments') })
export const useCheckout = () =>
  useMutation({
    mutationFn: (months: number) =>
      api<{ checkoutUrl: string; orderCode: number; amount: number }>('/billing/checkout', { method: 'POST', body: { months } }),
  })
