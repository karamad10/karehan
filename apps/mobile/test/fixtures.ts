import type { Role } from "@karehan/shared";

export function createMockUser(overrides: Record<string, unknown> = {}) {
  return {
    id: "user-1",
    email: "person@example.com",
    email_confirmed_at: "2026-01-01T00:00:00.000Z",
    app_metadata: {},
    user_metadata: {},
    aud: "authenticated",
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

export function createMockSession(overrides: Record<string, unknown> = {}) {
  return {
    access_token: "access-token",
    refresh_token: "refresh-token",
    expires_in: 3600,
    token_type: "bearer",
    user: createMockUser(),
    ...overrides,
  };
}

export function createMockProfile(overrides: { id?: string; email?: string; role?: Role; onboarding_completed?: boolean } = {}) {
  return {
    id: overrides.id ?? "user-1",
    email: overrides.email ?? "person@example.com",
    role: overrides.role ?? "job_seeker",
    status: "active",
    full_name: "Test Person",
    avatar_url: null,
    onboarding_completed: overrides.onboarding_completed ?? false,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
}
