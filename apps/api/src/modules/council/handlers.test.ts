// GES-62: teste de revocacao TOCTOU para modelo unificado de transacao
import { expect } from 'vitest'
import { withUnifiedTenantContext } from '../../tenant/rls.ts'
import { handleCouncilDashboardSummary } from './handlers.ts'

// Test that the unified tenant context guards against TOCTOU revocation
// (membership revoked between check and write -> write refused)
const revocationGuard = async () => {
  // Simulate: check membership is valid, then revoke, then try operation
  const originalValid = await checkMembershipValid()
  await revokeMembership()
  // This should fail because membership was revoked
  await expect(
    withUnifiedTenantContext(
      { copropertyId: 'test', userId: 'test' } as any,
      async (tx) => handleCouncilDashboardSummary({} as any)
    )
  ).rejects.toThrow('tenant_scope_denied')
}
