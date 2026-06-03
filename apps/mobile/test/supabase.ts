export function createAuthMock() {
  return {
    getSession: jest.fn(async () => ({ data: { session: null }, error: null })),
    onAuthStateChange: jest.fn(() => ({
      data: { subscription: { unsubscribe: jest.fn() } },
    })),
    signUp: jest.fn(async () => ({ data: { user: null, session: null }, error: null })),
    signInWithPassword: jest.fn(async () => ({ data: { user: null, session: null }, error: null })),
    resetPasswordForEmail: jest.fn(async () => ({ data: {}, error: null })),
    resend: jest.fn(async () => ({ data: {}, error: null })),
    updateUser: jest.fn(async () => ({ data: { user: null }, error: null })),
    signOut: jest.fn(async () => ({ error: null })),
    signInWithOAuth: jest.fn(async () => ({ data: { provider: "google", url: null }, error: null })),
  };
}

export function createSupabaseMock() {
  const auth = createAuthMock();
  const single = jest.fn(async () => ({ data: null, error: null }));
  const queryBuilder = {
    select: jest.fn(() => queryBuilder),
    eq: jest.fn(() => queryBuilder),
    single,
  };

  return {
    auth,
    from: jest.fn(() => queryBuilder),
    rpc: jest.fn(async () => ({ data: null, error: null })),
    queryBuilder,
  };
}
