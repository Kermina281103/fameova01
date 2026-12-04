/**
 * Backend capabilities the frontend is READY for but the current backend does not provide yet.
 *
 * Every flag points to an entry in BACKEND_ISSUES.md (project root).
 * While a flag is false, the UI shows a clear "not available yet" state instead of
 * calling a missing/broken endpoint or pretending the feature works.
 *
 * When the backend fix is deployed: switch the flag to true. No other frontend change is needed.
 */
export const BACKEND_FEATURES = {
  /**
   * P1 — GET /api/PrescriptionOrder/getAll ignores a null customerId
   * Was broken on feature/Front-contracts (4e289c8): the filter was `x.CustomerId == customerId`.
   * Fixed by backend-patches/03-front-contracts-remaining-fixes.patch (applied locally 20 Nov 2026).
   */
  prescriptionAdminList: true,

  // P2 (customer details) and P3 (clarification reply) need no flag: PrescriptionService detects
  // what myWithId returns, and the reply form explains a 403/415 refusal. They work as soon as
  // the backend fix is deployed.

  /** P4 — PrescriptionOrder.CustomerNotes. Delivered in feature/Front-contracts (4e289c8). */
  prescriptionNotes: true,

  /** M1 — POST /api/Medicine accepts InitialBatch.* (one SaveChanges). Delivered in feature/Front-contracts. */
  medicineInitialBatchAtomic: true,

  /** D1..D4 — /api/Dashboard/* analytics endpoints. Delivered in feature/Front-contracts. */
  dashboardAnalytics: true,
} as const;

export type BackendFeature = keyof typeof BACKEND_FEATURES;
