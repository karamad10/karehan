import { NO_DATA_COLLECTION, scrubBreadcrumb, scrubReport } from "@talentsouq/shared/src/error-report";

/**
 * Error reports go to Sentry (EU), project "admin". Off without the address,
 * which only the Production environment on Vercel has: local work, tests and
 * previews send nothing. Reports carry no personal data, see error-report.ts.
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

export const sentryOptions = {
  dsn,
  enabled: Boolean(dsn),
  dataCollection: NO_DATA_COLLECTION,
  beforeSend: scrubReport,
  beforeBreadcrumb: scrubBreadcrumb,
};
