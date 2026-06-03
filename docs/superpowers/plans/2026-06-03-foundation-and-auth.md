# Foundation & Auth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the Karehan monorepo and ship a working authentication foundation — role selection, email/password + Google/Apple sign-in, email verification, password reset — landing each role in its own navigation shell, backed by a Supabase identity model with Row-Level Security.

**Architecture:** pnpm-workspaces monorepo with an Expo (React Native, TypeScript) mobile app, a Next.js admin app, and a shared package for types/zod/Supabase client. Supabase provides Auth, Postgres (with RLS), and Storage. The mobile app uses Expo Router for file-based routing and an `AuthProvider` that derives a single auth `status` (`loading | signedOut | unverified | signedIn`) used to guard route groups.

**Tech Stack:** pnpm, TypeScript, Expo SDK 53 + Expo Router, Next.js (App Router), supabase-js v2, Supabase CLI, expo-secure-store, TanStack Query, react-hook-form + zod, Jest + React Native Testing Library, GitHub Actions, EAS.

---

## Spec reference

Implements `docs/superpowers/specs/2026-06-03-foundation-and-auth-design.md`. Read it before starting.

## Conventions for every task

- Work from the repo root: `/Users/karam.salloum@new10.com/Library/CloudStorage/OneDrive-New10/Desktop/RepoK/karehan`.
- Commit after each task with the message shown in its final step.
- "Run" commands are exact; "Expected" describes the pass/fail signal to look for.
- Scaffolding steps (installing/generating) verify by running typecheck/test, not by a unit test.

## File structure (what gets created and why)

```
karehan/
├─ package.json                     # root scripts, devDeps (turbo-free; pnpm -r)
├─ pnpm-workspace.yaml              # workspace globs
├─ tsconfig.base.json               # shared compiler options
├─ .github/workflows/ci.yml         # lint + typecheck + test on PRs
├─ packages/shared/
│  ├─ package.json
│  ├─ tsconfig.json
│  └─ src/
│     ├─ index.ts                   # re-exports
│     ├─ roles.ts                   # Role type + constants
│     ├─ database.types.ts          # generated from Supabase
│     ├─ supabase.ts                # createSupabaseClient(storage) factory
│     ├─ validation.ts              # zod schemas (signUp, login, reset…)
│     └─ __tests__/validation.test.ts
├─ apps/mobile/
│  ├─ package.json
│  ├─ app.json
│  ├─ tsconfig.json
│  ├─ jest.config.js / jest.setup.ts
│  ├─ app/                          # Expo Router routes
│  │  ├─ _layout.tsx                # root: AuthProvider + guard
│  │  ├─ (auth)/role.tsx
│  │  ├─ (auth)/sign-up.tsx
│  │  ├─ (auth)/login.tsx
│  │  ├─ (auth)/forgot-password.tsx
│  │  ├─ (verify)/verify-email.tsx
│  │  ├─ (seeker)/_layout.tsx       # seeker tabs
│  │  ├─ (seeker)/jobs.tsx | saved.tsx | applications.tsx | profile.tsx
│  │  ├─ (employer)/_layout.tsx     # employer tabs
│  │  └─ (employer)/dashboard.tsx | jobs.tsx | applicants.tsx | profile.tsx
│  └─ src/
│     ├─ auth/AuthProvider.tsx      # session + profile + status + actions
│     ├─ auth/useAuth.ts
│     ├─ lib/supabase.ts            # configured client (SecureStore adapter)
│     ├─ lib/routeForStatus.ts      # pure status→route mapping (unit-tested)
│     ├─ theme/tokens.ts            # design tokens (placeholder brand values)
│     ├─ theme/ThemeProvider.tsx
│     └─ ui/{Button,Input,Text,Screen,NotificationBell}.tsx
├─ apps/admin/                      # Next.js skeleton (login placeholder only)
│  └─ … (create-next-app output)
└─ supabase/
   ├─ config.toml                   # from `supabase init`
   ├─ migrations/
   │  ├─ 0001_profiles.sql
   │  ├─ 0002_role_extensions.sql
   │  ├─ 0003_handle_new_user.sql
   │  ├─ 0004_rls.sql
   │  └─ 0005_storage.sql
   └─ tests/rls.integration.test.ts # two-user RLS isolation (Jest, local stack)
```

---

# Phase A — Monorepo & tooling

### Task 1: Initialize pnpm workspace root

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`

- [ ] **Step 1: Create `pnpm-workspace.yaml`**

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

- [ ] **Step 2: Create root `package.json`**

```json
{
  "name": "karehan",
  "private": true,
  "packageManager": "pnpm@9.12.0",
  "scripts": {
    "lint": "pnpm -r lint",
    "typecheck": "pnpm -r typecheck",
    "test": "pnpm -r test"
  },
  "devDependencies": {
    "typescript": "^5.6.3"
  }
}
```

- [ ] **Step 3: Create `tsconfig.base.json`**

```json
{
  "compilerOptions": {
    "strict": true,
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "forceConsistentCasingInFileNames": true,
    "noUncheckedIndexedAccess": true
  }
}
```

- [ ] **Step 4: Install pnpm and verify**

Run: `corepack enable && pnpm install`
Expected: completes with "Done" and creates `pnpm-lock.yaml` (no packages yet is fine).

- [ ] **Step 5: Commit**

```bash
git add package.json pnpm-workspace.yaml tsconfig.base.json pnpm-lock.yaml
git commit -m "chore: initialize pnpm monorepo root"
```

---

### Task 2: Create the shared package skeleton

**Files:**
- Create: `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/src/index.ts`, `packages/shared/src/roles.ts`

- [ ] **Step 1: Create `packages/shared/package.json`**

```json
{
  "name": "@karehan/shared",
  "version": "0.0.0",
  "private": true,
  "main": "src/index.ts",
  "types": "src/index.ts",
  "scripts": {
    "typecheck": "tsc --noEmit",
    "test": "jest --passWithNoTests",
    "lint": "eslint src --max-warnings=0"
  },
  "dependencies": {
    "@supabase/supabase-js": "^2.45.4",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/jest": "^29.5.13",
    "eslint": "^9.12.0",
    "jest": "^29.7.0",
    "ts-jest": "^29.2.5",
    "typescript": "^5.6.3"
  }
}
```

- [ ] **Step 2: Create `packages/shared/tsconfig.json`**

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": { "rootDir": "src", "types": ["jest", "node"] },
  "include": ["src"]
}
```

- [ ] **Step 3: Create `packages/shared/src/roles.ts`**

```ts
export const ROLES = ["job_seeker", "employer", "admin"] as const;
export type Role = (typeof ROLES)[number];

/** Roles a user can self-select at signup (admin is internal-only). */
export const SIGNUP_ROLES = ["job_seeker", "employer"] as const;
export type SignupRole = (typeof SIGNUP_ROLES)[number];
```

- [ ] **Step 4: Create `packages/shared/src/index.ts`**

```ts
export * from "./roles";
```

- [ ] **Step 5: Create `packages/shared/jest.config.js`**

```js
module.exports = { preset: "ts-jest", testEnvironment: "node" };
```

- [ ] **Step 6: Install and typecheck**

Run: `pnpm install && pnpm --filter @karehan/shared typecheck`
Expected: typecheck passes (no errors).

- [ ] **Step 7: Commit**

```bash
git add packages/shared pnpm-lock.yaml
git commit -m "feat(shared): add roles and package skeleton"
```

---

### Task 3: Add shared validation schemas (TDD)

**Files:**
- Create: `packages/shared/src/validation.ts`
- Test: `packages/shared/src/__tests__/validation.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { signUpSchema, loginSchema, newPasswordSchema } from "../validation";

describe("signUpSchema", () => {
  it("accepts a valid seeker signup", () => {
    const r = signUpSchema.safeParse({
      email: "a@b.com", password: "Sup3rSecret", role: "job_seeker",
    });
    expect(r.success).toBe(true);
  });

  it("rejects a short password", () => {
    const r = signUpSchema.safeParse({
      email: "a@b.com", password: "short", role: "employer",
    });
    expect(r.success).toBe(false);
  });

  it("rejects an invalid role", () => {
    const r = signUpSchema.safeParse({
      email: "a@b.com", password: "Sup3rSecret", role: "admin",
    });
    expect(r.success).toBe(false);
  });

  it("rejects a malformed email", () => {
    const r = signUpSchema.safeParse({
      email: "nope", password: "Sup3rSecret", role: "job_seeker",
    });
    expect(r.success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("requires email and password", () => {
    expect(loginSchema.safeParse({ email: "", password: "" }).success).toBe(false);
  });
});

describe("newPasswordSchema", () => {
  it("requires matching confirmation", () => {
    const r = newPasswordSchema.safeParse({ password: "Sup3rSecret", confirm: "different" });
    expect(r.success).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @karehan/shared test`
Expected: FAIL — `Cannot find module '../validation'`.

- [ ] **Step 3: Write minimal implementation**

```ts
// packages/shared/src/validation.ts
import { z } from "zod";
import { SIGNUP_ROLES } from "./roles";

const password = z.string().min(8, "Password must be at least 8 characters");

export const signUpSchema = z.object({
  email: z.string().email(),
  password,
  role: z.enum(SIGNUP_ROLES),
});
export type SignUpInput = z.infer<typeof signUpSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, "Password is required"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const resetRequestSchema = z.object({ email: z.string().email() });

export const newPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    message: "Passwords do not match",
    path: ["confirm"],
  });
```

- [ ] **Step 4: Export from index**

Add to `packages/shared/src/index.ts`:

```ts
export * from "./validation";
```

- [ ] **Step 5: Run test to verify it passes**

Run: `pnpm --filter @karehan/shared test`
Expected: PASS — all assertions green.

- [ ] **Step 6: Commit**

```bash
git add packages/shared
git commit -m "feat(shared): add zod validation schemas"
```

---

### Task 4: Scaffold the Expo mobile app

**Files:**
- Create: `apps/mobile/*` (Expo template output), then adjust `package.json` name

- [ ] **Step 1: Generate the app**

Run: `pnpm dlx create-expo-app@latest apps/mobile --template tabs`
Expected: creates an Expo Router project under `apps/mobile`.

- [ ] **Step 2: Rename the package**

Set `"name": "@karehan/mobile"` in `apps/mobile/package.json`, and ensure these scripts exist:

```json
"scripts": {
  "start": "expo start",
  "ios": "expo start --ios",
  "android": "expo start --android",
  "typecheck": "tsc --noEmit",
  "lint": "expo lint",
  "test": "jest"
}
```

- [ ] **Step 3: Add the shared package as a dependency**

Add to `apps/mobile/package.json` dependencies: `"@karehan/shared": "workspace:*"`. Then run `pnpm install`.
Expected: install links the workspace package.

- [ ] **Step 4: Reset the starter routes**

Delete the generated example screens under `apps/mobile/app` (keep `app/_layout.tsx` for now). Replace `app/index.tsx` with a temporary placeholder:

```tsx
import { Text, View } from "react-native";
export default function Index() {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      <Text>Karehan</Text>
    </View>
  );
}
```

- [ ] **Step 5: Verify it typechecks and boots**

Run: `pnpm --filter @karehan/mobile typecheck`
Expected: passes. (Optionally `pnpm --filter @karehan/mobile start` then quit.)

- [ ] **Step 6: Commit**

```bash
git add apps/mobile pnpm-lock.yaml
git commit -m "feat(mobile): scaffold Expo Router app"
```

---

### Task 5: Configure Jest + a first passing test in mobile

**Files:**
- Create: `apps/mobile/jest.config.js`, `apps/mobile/jest.setup.ts`, `apps/mobile/src/lib/routeForStatus.ts`, `apps/mobile/src/lib/__tests__/routeForStatus.test.ts`

- [ ] **Step 1: Add test deps**

Run:
```bash
pnpm --filter @karehan/mobile add -D jest jest-expo @testing-library/react-native @types/jest
```
Expected: deps added.

- [ ] **Step 2: Create `apps/mobile/jest.config.js`**

```js
module.exports = {
  preset: "jest-expo",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@react-navigation/.*|@karehan/.*))",
  ],
};
```

- [ ] **Step 3: Create `apps/mobile/jest.setup.ts`**

```ts
import "@testing-library/react-native/extend-expect";
```

- [ ] **Step 4: Write the failing test for the pure route mapper**

```ts
// apps/mobile/src/lib/__tests__/routeForStatus.test.ts
import { routeForStatus } from "../routeForStatus";

describe("routeForStatus", () => {
  it("sends signed-out users to role selection", () => {
    expect(routeForStatus("signedOut", null)).toBe("/(auth)/role");
  });
  it("sends unverified users to verify-email", () => {
    expect(routeForStatus("unverified", null)).toBe("/(verify)/verify-email");
  });
  it("sends signed-in seekers to the seeker tabs", () => {
    expect(routeForStatus("signedIn", "job_seeker")).toBe("/(seeker)/jobs");
  });
  it("sends signed-in employers to the employer tabs", () => {
    expect(routeForStatus("signedIn", "employer")).toBe("/(employer)/dashboard");
  });
  it("returns null while loading", () => {
    expect(routeForStatus("loading", null)).toBeNull();
  });
});
```

- [ ] **Step 5: Run test to verify it fails**

Run: `pnpm --filter @karehan/mobile test`
Expected: FAIL — `Cannot find module '../routeForStatus'`.

- [ ] **Step 6: Implement the route mapper**

```ts
// apps/mobile/src/lib/routeForStatus.ts
import type { Role } from "@karehan/shared";

export type AuthStatus = "loading" | "signedOut" | "unverified" | "signedIn";

export function routeForStatus(status: AuthStatus, role: Role | null): string | null {
  switch (status) {
    case "loading":
      return null;
    case "signedOut":
      return "/(auth)/role";
    case "unverified":
      return "/(verify)/verify-email";
    case "signedIn":
      return role === "employer" ? "/(employer)/dashboard" : "/(seeker)/jobs";
  }
}
```

- [ ] **Step 7: Run test to verify it passes**

Run: `pnpm --filter @karehan/mobile test`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add apps/mobile
git commit -m "test(mobile): configure jest and add routeForStatus mapper"
```

---

### Task 6: Scaffold the Next.js admin app (skeleton only)

**Files:**
- Create: `apps/admin/*` (create-next-app output)

- [ ] **Step 1: Generate the app**

Run:
```bash
pnpm dlx create-next-app@latest apps/admin --ts --app --eslint --no-tailwind --import-alias "@/*" --use-pnpm --no-src-dir
```
Expected: Next.js app created under `apps/admin`.

- [ ] **Step 2: Rename and add scripts**

Set `"name": "@karehan/admin"`; ensure scripts include `"typecheck": "tsc --noEmit"`, `"lint": "next lint"`, and add `"test": "echo \"no tests yet\" && exit 0"`.

- [ ] **Step 3: Replace the home page with a placeholder**

```tsx
// apps/admin/app/page.tsx
export default function Home() {
  return <main style={{ padding: 32 }}><h1>Karehan Admin</h1><p>Coming soon.</p></main>;
}
```

- [ ] **Step 4: Verify**

Run: `pnpm install && pnpm --filter @karehan/admin typecheck`
Expected: passes.

- [ ] **Step 5: Commit**

```bash
git add apps/admin pnpm-lock.yaml
git commit -m "feat(admin): scaffold Next.js admin skeleton"
```

---

### Task 7: Add CI (lint + typecheck + test)

**Files:**
- Create: `.github/workflows/ci.yml`

- [ ] **Step 1: Create the workflow**

```yaml
name: CI
on:
  pull_request:
  push:
    branches: [main]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 9 }
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: "pnpm" }
      - run: pnpm install --frozen-lockfile
      - run: pnpm -r typecheck
      - run: pnpm -r lint
      - run: pnpm -r test
```

- [ ] **Step 2: Verify the commands locally**

Run: `pnpm -r typecheck && pnpm -r test`
Expected: all workspaces pass.

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: add lint/typecheck/test workflow"
```

---

# Phase B — Design system foundation

### Task 8: Theme tokens + ThemeProvider (TDD on token shape)

**Files:**
- Create: `apps/mobile/src/theme/tokens.ts`, `apps/mobile/src/theme/ThemeProvider.tsx`, `apps/mobile/src/theme/useTheme.ts`
- Test: `apps/mobile/src/theme/__tests__/tokens.test.ts`

> Brand assets are not yet delivered; use placeholder values now and swap real brand colours/type when they arrive (single file to change).

- [ ] **Step 1: Write the failing test**

```ts
// apps/mobile/src/theme/__tests__/tokens.test.ts
import { tokens } from "../tokens";

it("exposes seeker and employer accent colours and spacing scale", () => {
  expect(tokens.color.seeker).toMatch(/^#/);
  expect(tokens.color.employer).toMatch(/^#/);
  expect(tokens.spacing.md).toBeGreaterThan(0);
  expect(tokens.radius.md).toBeGreaterThan(0);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @karehan/mobile test tokens`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement tokens**

```ts
// apps/mobile/src/theme/tokens.ts
export const tokens = {
  color: {
    seeker: "#34c759",     // placeholder — replace with brand
    employer: "#4f8cff",   // placeholder — replace with brand
    text: "#1a1a2e",
    muted: "#6b7280",
    bg: "#f4f5f8",
    surface: "#ffffff",
    danger: "#ff3b30",
    border: "#e5e7eb",
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  radius: { sm: 6, md: 10, lg: 16 },
  font: { sm: 13, md: 15, lg: 20, xl: 28 },
} as const;

export type Tokens = typeof tokens;
```

- [ ] **Step 4: Implement ThemeProvider + useTheme**

```tsx
// apps/mobile/src/theme/ThemeProvider.tsx
import { createContext, type ReactNode } from "react";
import { tokens, type Tokens } from "./tokens";

export const ThemeContext = createContext<Tokens>(tokens);

export function ThemeProvider({ children }: { children: ReactNode }) {
  return <ThemeContext.Provider value={tokens}>{children}</ThemeContext.Provider>;
}
```

```ts
// apps/mobile/src/theme/useTheme.ts
import { useContext } from "react";
import { ThemeContext } from "./ThemeProvider";
export const useTheme = () => useContext(ThemeContext);
```

- [ ] **Step 5: Run test to verify it passes**

Run: `pnpm --filter @karehan/mobile test tokens`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/mobile/src/theme
git commit -m "feat(mobile): add design tokens and theme provider"
```

---

### Task 9: Core UI components (Button, Input, Text, Screen)

**Files:**
- Create: `apps/mobile/src/ui/Text.tsx`, `Button.tsx`, `Input.tsx`, `Screen.tsx`, `index.ts`
- Test: `apps/mobile/src/ui/__tests__/Button.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// apps/mobile/src/ui/__tests__/Button.test.tsx
import { render, screen, fireEvent } from "@testing-library/react-native";
import { Button } from "../Button";

it("renders label and fires onPress", () => {
  const onPress = jest.fn();
  render(<Button label="Continue" onPress={onPress} />);
  fireEvent.press(screen.getByText("Continue"));
  expect(onPress).toHaveBeenCalledTimes(1);
});

it("does not fire onPress when disabled", () => {
  const onPress = jest.fn();
  render(<Button label="Continue" onPress={onPress} disabled />);
  fireEvent.press(screen.getByText("Continue"));
  expect(onPress).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @karehan/mobile test Button`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the components**

```tsx
// apps/mobile/src/ui/Text.tsx
import { Text as RNText, type TextProps } from "react-native";
import { useTheme } from "../theme/useTheme";

export function Text({ style, ...rest }: TextProps) {
  const t = useTheme();
  return <RNText style={[{ color: t.color.text, fontSize: t.font.md }, style]} {...rest} />;
}
```

```tsx
// apps/mobile/src/ui/Button.tsx
import { Pressable, ActivityIndicator } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  accent?: "seeker" | "employer";
};

export function Button({ label, onPress, disabled, loading, accent = "seeker" }: Props) {
  const t = useTheme();
  const bg = disabled ? t.color.border : t.color[accent];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={{ backgroundColor: bg, padding: t.spacing.md, borderRadius: t.radius.md, alignItems: "center" }}
    >
      {loading ? <ActivityIndicator color="#fff" /> : <Text style={{ color: "#fff", fontWeight: "700" }}>{label}</Text>}
    </Pressable>
  );
}
```

```tsx
// apps/mobile/src/ui/Input.tsx
import { TextInput, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";

type Props = {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  error?: string;
  secureTextEntry?: boolean;
  autoCapitalize?: "none" | "sentences";
  keyboardType?: "default" | "email-address";
};

export function Input({ label, error, ...input }: Props) {
  const t = useTheme();
  return (
    <View style={{ gap: t.spacing.xs }}>
      <Text style={{ fontSize: t.font.sm, color: t.color.muted }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={{
          borderWidth: 1, borderColor: error ? t.color.danger : t.color.border,
          borderRadius: t.radius.sm, padding: t.spacing.sm, backgroundColor: t.color.surface,
        }}
        {...input}
      />
      {error ? <Text style={{ color: t.color.danger, fontSize: t.font.sm }}>{error}</Text> : null}
    </View>
  );
}
```

```tsx
// apps/mobile/src/ui/Screen.tsx
import { type ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";

export function Screen({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.color.bg }}>
      <View style={{ flex: 1, padding: t.spacing.lg, gap: t.spacing.md }}>{children}</View>
    </SafeAreaView>
  );
}
```

```ts
// apps/mobile/src/ui/index.ts
export * from "./Text";
export * from "./Button";
export * from "./Input";
export * from "./Screen";
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @karehan/mobile test Button`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/ui
git commit -m "feat(mobile): add core UI components"
```

---

# Phase C — Supabase backend

### Task 10: Initialize Supabase and the profiles table

**Files:**
- Create: `supabase/config.toml` (via init), `supabase/migrations/0001_profiles.sql`

- [ ] **Step 1: Init Supabase**

Run: `pnpm dlx supabase init`
Expected: creates `supabase/config.toml` and the `supabase/` folder.

- [ ] **Step 2: Start the local stack**

Run: `pnpm dlx supabase start`
Expected: prints local API URL, anon key, and service_role key. **Record the API URL and anon key** for later steps.

- [ ] **Step 3: Create `supabase/migrations/0001_profiles.sql`**

```sql
create type public.user_role as enum ('job_seeker', 'employer', 'admin');
create type public.account_status as enum ('active', 'suspended');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null,
  email text not null,
  full_name text,
  avatar_url text,
  onboarding_completed boolean not null default false,
  status public.account_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();
```

- [ ] **Step 4: Apply the migration**

Run: `pnpm dlx supabase migration up`
Expected: migration `0001_profiles` applied with no errors.

- [ ] **Step 5: Commit**

```bash
git add supabase/config.toml supabase/migrations/0001_profiles.sql
git commit -m "feat(db): add profiles table and migrations setup"
```

---

### Task 11: Role-extension tables

**Files:**
- Create: `supabase/migrations/0002_role_extensions.sql`

- [ ] **Step 1: Create the migration**

```sql
create table public.job_seeker_profiles (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  location text,
  phone text,
  headline text,
  bio text,
  cv_url text,
  completeness_pct int not null default 0
);

create table public.employer_profiles (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  company_name text,
  logo_url text,
  industry text,
  size text,
  website text,
  hq_location text,
  email_domain_verified boolean not null default false,
  license_verified boolean not null default false
);
```

- [ ] **Step 2: Apply and verify**

Run: `pnpm dlx supabase migration up`
Expected: `0002_role_extensions` applied.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/0002_role_extensions.sql
git commit -m "feat(db): add role extension tables"
```

---

### Task 12: Auto-create profile rows on signup (trigger)

**Files:**
- Create: `supabase/migrations/0003_handle_new_user.sql`

The mobile client passes the chosen role in `auth.signUp({ options: { data: { role } } })`, which lands in `raw_user_meta_data`.

- [ ] **Step 1: Create the migration**

```sql
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  chosen_role public.user_role;
begin
  chosen_role := coalesce(
    nullif(new.raw_user_meta_data->>'role', '')::public.user_role,
    'job_seeker'
  );

  insert into public.profiles (id, role, email, full_name)
  values (new.id, chosen_role, new.email, new.raw_user_meta_data->>'full_name');

  if chosen_role = 'employer' then
    insert into public.employer_profiles (profile_id) values (new.id);
  else
    insert into public.job_seeker_profiles (profile_id) values (new.id);
  end if;

  return new;
end; $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

- [ ] **Step 2: Apply and verify**

Run: `pnpm dlx supabase migration up`
Expected: `0003_handle_new_user` applied.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/0003_handle_new_user.sql
git commit -m "feat(db): auto-create profile and extension on signup"
```

---

### Task 13: Row-Level Security policies

**Files:**
- Create: `supabase/migrations/0004_rls.sql`

- [ ] **Step 1: Create the migration**

```sql
alter table public.profiles enable row level security;
alter table public.job_seeker_profiles enable row level security;
alter table public.employer_profiles enable row level security;

-- profiles: a user can read and update only their own row
create policy "own profile read" on public.profiles
  for select using (auth.uid() = id);
create policy "own profile update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- extension tables: owner-only access
create policy "own seeker read" on public.job_seeker_profiles
  for select using (auth.uid() = profile_id);
create policy "own seeker write" on public.job_seeker_profiles
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

create policy "own employer read" on public.employer_profiles
  for select using (auth.uid() = profile_id);
create policy "own employer write" on public.employer_profiles
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
```

> Inserts into these tables happen inside the `security definer` trigger, which bypasses RLS — so no insert policy is needed for signup. Cross-role read policies (e.g. employers viewing applicants) are added in the Applications sub-project.

- [ ] **Step 2: Apply and verify**

Run: `pnpm dlx supabase migration up`
Expected: `0004_rls` applied.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/0004_rls.sql
git commit -m "feat(db): enable RLS with owner-only policies"
```

---

### Task 14: Storage buckets + policies

**Files:**
- Create: `supabase/migrations/0005_storage.sql`

- [ ] **Step 1: Create the migration**

```sql
insert into storage.buckets (id, name, public) values
  ('avatars', 'avatars', true),
  ('company-logos', 'company-logos', true),
  ('cvs', 'cvs', false)
on conflict (id) do nothing;

-- Owners manage their own files; path convention: "{user_id}/{filename}"
create policy "own avatars" on storage.objects
  for all using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "own logos" on storage.objects
  for all using (bucket_id = 'company-logos' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'company-logos' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "own cvs" on storage.objects
  for all using (bucket_id = 'cvs' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'cvs' and auth.uid()::text = (storage.foldername(name))[1]);
```

- [ ] **Step 2: Apply and verify**

Run: `pnpm dlx supabase migration up`
Expected: `0005_storage` applied.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/0005_storage.sql
git commit -m "feat(db): provision storage buckets and owner policies"
```

---

### Task 15: Generate DB types into the shared package

**Files:**
- Create: `packages/shared/src/database.types.ts`
- Modify: `packages/shared/src/index.ts`, `packages/shared/src/supabase.ts`

- [ ] **Step 1: Generate types from the local DB**

Run:
```bash
pnpm dlx supabase gen types typescript --local > packages/shared/src/database.types.ts
```
Expected: file populated with a `Database` type including `profiles`, `job_seeker_profiles`, `employer_profiles`.

- [ ] **Step 2: Create the typed client factory**

```ts
// packages/shared/src/supabase.ts
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

export type KarehanClient = SupabaseClient<Database>;

export type CreateClientOptions = {
  url: string;
  anonKey: string;
  /** Platform storage adapter (e.g. expo-secure-store on device). */
  storage?: {
    getItem: (k: string) => Promise<string | null>;
    setItem: (k: string, v: string) => Promise<void>;
    removeItem: (k: string) => Promise<void>;
  };
};

export function createSupabaseClient(opts: CreateClientOptions): KarehanClient {
  return createClient<Database>(opts.url, opts.anonKey, {
    auth: {
      storage: opts.storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
}
```

- [ ] **Step 3: Export and helper types**

Add to `packages/shared/src/index.ts`:

```ts
export * from "./supabase";
export type { Database } from "./database.types";
```

- [ ] **Step 4: Typecheck**

Run: `pnpm --filter @karehan/shared typecheck`
Expected: passes.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src
git commit -m "feat(shared): generate DB types and typed Supabase client factory"
```

---

### Task 16: RLS isolation integration test (two users)

**Files:**
- Create: `supabase/tests/rls.integration.test.ts`, `supabase/tests/jest.config.js`, `supabase/tests/package.json`

> This is an integration test that requires the local Supabase stack running (`supabase start`). It is excluded from the default `pnpm -r test` (CI runs unit tests only) and run on demand.

- [ ] **Step 1: Create the test workspace package**

```json
// supabase/tests/package.json
{
  "name": "@karehan/db-tests",
  "private": true,
  "scripts": { "test:integration": "jest", "test": "echo \"integration only\" && exit 0", "typecheck": "tsc --noEmit", "lint": "echo skip" },
  "devDependencies": {
    "@supabase/supabase-js": "^2.45.4",
    "@types/jest": "^29.5.13",
    "jest": "^29.7.0",
    "ts-jest": "^29.2.5",
    "typescript": "^5.6.3"
  }
}
```

```js
// supabase/tests/jest.config.js
module.exports = { preset: "ts-jest", testEnvironment: "node", testMatch: ["**/*.integration.test.ts"] };
```

- [ ] **Step 2: Write the failing test**

```ts
// supabase/tests/rls.integration.test.ts
import { createClient } from "@supabase/supabase-js";

const URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const ANON = process.env.SUPABASE_ANON_KEY!; // export before running

const rnd = () => Math.random().toString(36).slice(2);

async function makeUser(role: "job_seeker" | "employer") {
  const client = createClient(URL, ANON);
  const email = `${rnd()}@example.com`;
  const { error } = await client.auth.signUp({
    email, password: "Sup3rSecret", options: { data: { role } },
  });
  if (error) throw error;
  // local stack auto-confirms when email confirmations are disabled in config
  await client.auth.signInWithPassword({ email, password: "Sup3rSecret" });
  const { data } = await client.auth.getUser();
  return { client, id: data.user!.id };
}

it("creates the right profile + extension on signup", async () => {
  const seeker = await makeUser("job_seeker");
  const { data: profile } = await seeker.client
    .from("profiles").select("role").eq("id", seeker.id).single();
  expect(profile?.role).toBe("job_seeker");

  const { data: ext } = await seeker.client
    .from("job_seeker_profiles").select("profile_id").eq("profile_id", seeker.id).single();
  expect(ext?.profile_id).toBe(seeker.id);
});

it("prevents one user from reading another user's profile", async () => {
  const a = await makeUser("job_seeker");
  const b = await makeUser("employer");
  const { data } = await a.client.from("profiles").select("id").eq("id", b.id);
  expect(data).toEqual([]); // RLS hides B's row from A
});
```

- [ ] **Step 3: Ensure local signups are usable in tests**

In `supabase/config.toml`, under `[auth.email]` set `enable_confirmations = false` for local dev (production keeps verification on; that's a Supabase dashboard setting). Restart: `pnpm dlx supabase stop && pnpm dlx supabase start`.

- [ ] **Step 4: Run the integration test**

Run:
```bash
export SUPABASE_URL=http://127.0.0.1:54321
export SUPABASE_ANON_KEY=<anon key from supabase start>
pnpm --filter @karehan/db-tests test:integration
```
Expected: first run FAILS only if policies/trigger are wrong; with Tasks 12–13 applied, both tests PASS.

- [ ] **Step 5: Commit**

```bash
git add supabase/tests
git commit -m "test(db): RLS isolation and signup trigger integration tests"
```

---

# Phase D — Auth client, provider & route guarding

### Task 17: Configure the mobile Supabase client with SecureStore

**Files:**
- Create: `apps/mobile/src/lib/supabase.ts`, `apps/mobile/.env.example`
- Modify: `apps/mobile/app.json` (expose env via `extra`)

- [ ] **Step 1: Add deps**

Run: `pnpm --filter @karehan/mobile add @supabase/supabase-js expo-secure-store @tanstack/react-query`
Expected: deps added.

- [ ] **Step 2: Create `apps/mobile/.env.example`**

```
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_ANON_KEY=replace-me
```

Create a real `.env` with the values from `supabase start` (gitignored).

- [ ] **Step 3: Create the configured client**

```ts
// apps/mobile/src/lib/supabase.ts
import * as SecureStore from "expo-secure-store";
import { createSupabaseClient } from "@karehan/shared";

const secureStorage = {
  getItem: (k: string) => SecureStore.getItemAsync(k),
  setItem: (k: string, v: string) => SecureStore.setItemAsync(k, v),
  removeItem: (k: string) => SecureStore.deleteItemAsync(k),
};

export const supabase = createSupabaseClient({
  url: process.env.EXPO_PUBLIC_SUPABASE_URL!,
  anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  storage: secureStorage,
});
```

- [ ] **Step 4: Typecheck**

Run: `pnpm --filter @karehan/mobile typecheck`
Expected: passes.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/lib/supabase.ts apps/mobile/.env.example apps/mobile/app.json
git commit -m "feat(mobile): configure Supabase client with secure storage"
```

---

### Task 18: AuthProvider + useAuth (status derivation)

**Files:**
- Create: `apps/mobile/src/auth/AuthProvider.tsx`, `apps/mobile/src/auth/useAuth.ts`, `apps/mobile/src/auth/deriveStatus.ts`
- Test: `apps/mobile/src/auth/__tests__/deriveStatus.test.ts`

- [ ] **Step 1: Write the failing test for status derivation**

```ts
// apps/mobile/src/auth/__tests__/deriveStatus.test.ts
import { deriveStatus } from "../deriveStatus";

it("loading when not yet initialized", () => {
  expect(deriveStatus({ initialized: false, session: null, emailConfirmed: false })).toBe("loading");
});
it("signedOut when no session", () => {
  expect(deriveStatus({ initialized: true, session: null, emailConfirmed: false })).toBe("signedOut");
});
it("unverified when session exists but email not confirmed", () => {
  expect(deriveStatus({ initialized: true, session: {} as any, emailConfirmed: false })).toBe("unverified");
});
it("signedIn when session exists and email confirmed", () => {
  expect(deriveStatus({ initialized: true, session: {} as any, emailConfirmed: true })).toBe("signedIn");
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @karehan/mobile test deriveStatus`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the pure deriver**

```ts
// apps/mobile/src/auth/deriveStatus.ts
import type { Session } from "@supabase/supabase-js";
import type { AuthStatus } from "../lib/routeForStatus";

export function deriveStatus(input: {
  initialized: boolean;
  session: Session | null;
  emailConfirmed: boolean;
}): AuthStatus {
  if (!input.initialized) return "loading";
  if (!input.session) return "signedOut";
  return input.emailConfirmed ? "signedIn" : "unverified";
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @karehan/mobile test deriveStatus`
Expected: PASS.

- [ ] **Step 5: Implement AuthProvider + useAuth**

```tsx
// apps/mobile/src/auth/AuthProvider.tsx
import { createContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import type { Role, SignupRole } from "@karehan/shared";
import { supabase } from "../lib/supabase";
import { deriveStatus } from "./deriveStatus";
import type { AuthStatus } from "../lib/routeForStatus";

type AuthValue = {
  status: AuthStatus;
  role: Role | null;
  signUpWithEmail: (email: string, password: string, role: SignupRole) => Promise<{ error?: string }>;
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ error?: string }>;
  resendVerification: (email: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<{ error?: string }>;
};

export const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialized, setInitialized] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<Role | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setInitialized(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setRole(null); return; }
    supabase.from("profiles").select("role").eq("id", session.user.id).single()
      .then(({ data }) => setRole((data?.role as Role) ?? null));
  }, [session]);

  const emailConfirmed = !!session?.user?.email_confirmed_at;
  const status = deriveStatus({ initialized, session, emailConfirmed });

  const value: AuthValue = {
    status,
    role,
    signUpWithEmail: async (email, password, role) => {
      const { error } = await supabase.auth.signUp({ email, password, options: { data: { role } } });
      return { error: error?.message };
    },
    signInWithEmail: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return { error: error?.message };
    },
    requestPasswordReset: async (email) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email);
      return { error: error?.message };
    },
    resendVerification: async (email) => {
      const { error } = await supabase.auth.resend({ type: "signup", email });
      return { error: error?.message };
    },
    signOut: async () => { await supabase.auth.signOut(); },
    deleteAccount: async () => {
      const { error } = await supabase.rpc("delete_own_account");
      if (!error) await supabase.auth.signOut();
      return { error: error?.message };
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
```

```ts
// apps/mobile/src/auth/useAuth.ts
import { useContext } from "react";
import { AuthContext } from "./AuthProvider";

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
```

- [ ] **Step 6: Add the account-deletion RPC migration**

Create `supabase/migrations/0006_delete_account.sql`:

```sql
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  delete from auth.users where id = auth.uid();  -- cascades to profiles + extensions + storage rows
end; $$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;
```

Run: `pnpm dlx supabase migration up` → applied. Then regenerate types (Task 15 Step 1 command) so `delete_own_account` is typed.

- [ ] **Step 7: Run tests + typecheck**

Run: `pnpm --filter @karehan/mobile test && pnpm --filter @karehan/mobile typecheck`
Expected: pass.

- [ ] **Step 8: Commit**

```bash
git add apps/mobile/src/auth supabase/migrations/0006_delete_account.sql packages/shared/src/database.types.ts
git commit -m "feat(mobile): add AuthProvider, status derivation, and account deletion"
```

---

### Task 19: Root layout with route guarding

**Files:**
- Modify: `apps/mobile/app/_layout.tsx`
- Delete: `apps/mobile/app/index.tsx` (placeholder no longer needed)

- [ ] **Step 1: Implement the guarded root layout**

```tsx
// apps/mobile/app/_layout.tsx
import { useEffect } from "react";
import { Slot, useRouter, useSegments } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "../src/theme/ThemeProvider";
import { AuthProvider } from "../src/auth/AuthProvider";
import { useAuth } from "../src/auth/useAuth";
import { routeForStatus } from "../src/lib/routeForStatus";

const queryClient = new QueryClient();

function Guard() {
  const { status, role } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    const target = routeForStatus(status, role);
    if (!target) return; // loading
    const current = "/" + segments.join("/");
    if (!current.startsWith(target.split("/").slice(0, 2).join("/"))) {
      router.replace(target as never);
    }
  }, [status, role, segments]);

  return <Slot />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <Guard />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
```

- [ ] **Step 2: Remove the old placeholder route**

Run: `rm apps/mobile/app/index.tsx`
Expected: file removed (routing is now driven by the guard).

- [ ] **Step 3: Typecheck**

Run: `pnpm --filter @karehan/mobile typecheck`
Expected: passes (route group screens are created in the next tasks; until then expo-router may warn at runtime — acceptable mid-build).

- [ ] **Step 4: Commit**

```bash
git add apps/mobile/app/_layout.tsx
git commit -m "feat(mobile): guard routes by auth status"
```

---

# Phase E — Auth screens

### Task 20: Role selection screen

**Files:**
- Create: `apps/mobile/app/(auth)/role.tsx`
- Test: `apps/mobile/app/(auth)/__tests__/role.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// apps/mobile/app/(auth)/__tests__/role.test.tsx
import { render, screen } from "@testing-library/react-native";
import RoleScreen from "../role";

jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));

it("offers both roles", () => {
  render(<RoleScreen />);
  expect(screen.getByText(/Job Seeker/i)).toBeOnTheScreen();
  expect(screen.getByText(/Employer/i)).toBeOnTheScreen();
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @karehan/mobile test role`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the screen**

```tsx
// apps/mobile/app/(auth)/role.tsx
import { useRouter } from "expo-router";
import { Screen, Text, Button } from "../../src/ui";
import type { SignupRole } from "@karehan/shared";

export default function RoleScreen() {
  const router = useRouter();
  const choose = (role: SignupRole) =>
    router.push({ pathname: "/(auth)/sign-up", params: { role } });

  return (
    <Screen>
      <Text style={{ fontSize: 28, fontWeight: "800" }}>Welcome to Karehan</Text>
      <Text style={{ color: "#6b7280" }}>How will you use the app?</Text>
      <Button label="I'm a Job Seeker" accent="seeker" onPress={() => choose("job_seeker")} />
      <Button label="I'm an Employer" accent="employer" onPress={() => choose("employer")} />
    </Screen>
  );
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @karehan/mobile test role`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "apps/mobile/app/(auth)/role.tsx" "apps/mobile/app/(auth)/__tests__/role.test.tsx"
git commit -m "feat(mobile): add role selection screen"
```

---

### Task 21: Sign-up screen (email/password) with validation

**Files:**
- Create: `apps/mobile/app/(auth)/sign-up.tsx`
- Test: `apps/mobile/app/(auth)/__tests__/sign-up.test.tsx`

- [ ] **Step 1: Add react-hook-form**

Run: `pnpm --filter @karehan/mobile add react-hook-form @hookform/resolvers`
Expected: deps added.

- [ ] **Step 2: Write the failing test (shows validation error)**

```tsx
// apps/mobile/app/(auth)/__tests__/sign-up.test.tsx
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import SignUpScreen from "../sign-up";

const signUpWithEmail = jest.fn(async () => ({}));
jest.mock("../../../src/auth/useAuth", () => ({ useAuth: () => ({ signUpWithEmail }) }));
jest.mock("expo-router", () => ({ useRouter: () => ({ replace: jest.fn() }), useLocalSearchParams: () => ({ role: "job_seeker" }) }));

it("shows an error for a short password and does not submit", async () => {
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "a@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "short");
  fireEvent.press(screen.getByText("Create account"));
  await waitFor(() => expect(screen.getByText(/at least 8 characters/i)).toBeOnTheScreen());
  expect(signUpWithEmail).not.toHaveBeenCalled();
});
```

- [ ] **Step 3: Run to verify it fails**

Run: `pnpm --filter @karehan/mobile test sign-up`
Expected: FAIL — module not found.

- [ ] **Step 4: Implement the screen**

```tsx
// apps/mobile/app/(auth)/sign-up.tsx
import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import { signUpSchema, type SignUpInput, type SignupRole } from "@karehan/shared";
import { Screen, Text, Input, Button } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";

export default function SignUpScreen() {
  const { role } = useLocalSearchParams<{ role: SignupRole }>();
  const router = useRouter();
  const { signUpWithEmail } = useAuth();
  const [serverError, setServerError] = useState<string>();
  const { control, handleSubmit, formState } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { email: "", password: "", role: role ?? "job_seeker" },
  });

  const onSubmit = handleSubmit(async (values) => {
    const { error } = await signUpWithEmail(values.email, values.password, values.role);
    if (error) return setServerError(error);
    router.replace("/(verify)/verify-email");
  });

  return (
    <Screen>
      <Text style={{ fontSize: 24, fontWeight: "800" }}>Create your account</Text>
      <Controller control={control} name="email" render={({ field, fieldState }) => (
        <Input label="Email" value={field.value} onChangeText={field.onChange}
          autoCapitalize="none" keyboardType="email-address" error={fieldState.error?.message} />
      )} />
      <Controller control={control} name="password" render={({ field, fieldState }) => (
        <Input label="Password" value={field.value} onChangeText={field.onChange}
          secureTextEntry error={fieldState.error?.message} />
      )} />
      {serverError ? <Text style={{ color: "#ff3b30" }}>{serverError}</Text> : null}
      <Button label="Create account" accent={role === "employer" ? "employer" : "seeker"}
        loading={formState.isSubmitting} onPress={onSubmit} />
      <Button label="I already have an account" accent="seeker" onPress={() => router.push("/(auth)/login")} />
    </Screen>
  );
}
```

- [ ] **Step 5: Run to verify it passes**

Run: `pnpm --filter @karehan/mobile test sign-up`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add "apps/mobile/app/(auth)/sign-up.tsx" "apps/mobile/app/(auth)/__tests__/sign-up.test.tsx" apps/mobile/package.json pnpm-lock.yaml
git commit -m "feat(mobile): add email/password sign-up with validation"
```

---

### Task 22: Login screen

**Files:**
- Create: `apps/mobile/app/(auth)/login.tsx`
- Test: `apps/mobile/app/(auth)/__tests__/login.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// apps/mobile/app/(auth)/__tests__/login.test.tsx
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import LoginScreen from "../login";

const signInWithEmail = jest.fn(async () => ({}));
jest.mock("../../../src/auth/useAuth", () => ({ useAuth: () => ({ signInWithEmail }) }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));

it("submits valid credentials", async () => {
  render(<LoginScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "a@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  fireEvent.press(screen.getByText("Log in"));
  await waitFor(() => expect(signInWithEmail).toHaveBeenCalledWith("a@b.com", "Sup3rSecret"));
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @karehan/mobile test login`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the screen**

```tsx
// apps/mobile/app/(auth)/login.tsx
import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { loginSchema, type LoginInput } from "@karehan/shared";
import { Screen, Text, Input, Button } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";

export default function LoginScreen() {
  const router = useRouter();
  const { signInWithEmail } = useAuth();
  const [serverError, setServerError] = useState<string>();
  const { control, handleSubmit, formState } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    const { error } = await signInWithEmail(values.email, values.password);
    if (error) setServerError(error); // success → root guard redirects
  });

  return (
    <Screen>
      <Text style={{ fontSize: 24, fontWeight: "800" }}>Welcome back</Text>
      <Controller control={control} name="email" render={({ field, fieldState }) => (
        <Input label="Email" value={field.value} onChangeText={field.onChange}
          autoCapitalize="none" keyboardType="email-address" error={fieldState.error?.message} />
      )} />
      <Controller control={control} name="password" render={({ field, fieldState }) => (
        <Input label="Password" value={field.value} onChangeText={field.onChange}
          secureTextEntry error={fieldState.error?.message} />
      )} />
      {serverError ? <Text style={{ color: "#ff3b30" }}>{serverError}</Text> : null}
      <Button label="Log in" loading={formState.isSubmitting} onPress={onSubmit} />
      <Button label="Forgot password?" accent="seeker" onPress={() => router.push("/(auth)/forgot-password")} />
    </Screen>
  );
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @karehan/mobile test login`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "apps/mobile/app/(auth)/login.tsx" "apps/mobile/app/(auth)/__tests__/login.test.tsx"
git commit -m "feat(mobile): add login screen"
```

---

### Task 23: Forgot-password screen

**Files:**
- Create: `apps/mobile/app/(auth)/forgot-password.tsx`
- Test: `apps/mobile/app/(auth)/__tests__/forgot-password.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// apps/mobile/app/(auth)/__tests__/forgot-password.test.tsx
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import ForgotPasswordScreen from "../forgot-password";

const requestPasswordReset = jest.fn(async () => ({}));
jest.mock("../../../src/auth/useAuth", () => ({ useAuth: () => ({ requestPasswordReset }) }));

it("requests a reset email and shows confirmation", async () => {
  render(<ForgotPasswordScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "a@b.com");
  fireEvent.press(screen.getByText("Send reset link"));
  await waitFor(() => expect(requestPasswordReset).toHaveBeenCalledWith("a@b.com"));
  expect(screen.getByText(/check your email/i)).toBeOnTheScreen();
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @karehan/mobile test forgot-password`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the screen**

```tsx
// apps/mobile/app/(auth)/forgot-password.tsx
import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { resetRequestSchema } from "@karehan/shared";
import { Screen, Text, Input, Button } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";

type FormInput = { email: string };

export default function ForgotPasswordScreen() {
  const { requestPasswordReset } = useAuth();
  const [sent, setSent] = useState(false);
  const { control, handleSubmit, formState } = useForm<FormInput>({
    resolver: zodResolver(resetRequestSchema), defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    await requestPasswordReset(values.email);
    setSent(true);
  });

  if (sent) {
    return (
      <Screen>
        <Text style={{ fontSize: 22, fontWeight: "800" }}>Check your email</Text>
        <Text style={{ color: "#6b7280" }}>We sent a password reset link if that account exists.</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={{ fontSize: 22, fontWeight: "800" }}>Reset your password</Text>
      <Controller control={control} name="email" render={({ field, fieldState }) => (
        <Input label="Email" value={field.value} onChangeText={field.onChange}
          autoCapitalize="none" keyboardType="email-address" error={fieldState.error?.message} />
      )} />
      <Button label="Send reset link" loading={formState.isSubmitting} onPress={onSubmit} />
    </Screen>
  );
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @karehan/mobile test forgot-password`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "apps/mobile/app/(auth)/forgot-password.tsx" "apps/mobile/app/(auth)/__tests__/forgot-password.test.tsx"
git commit -m "feat(mobile): add forgot-password screen"
```

---

### Task 24: Verify-email screen

**Files:**
- Create: `apps/mobile/app/(verify)/verify-email.tsx`
- Test: `apps/mobile/app/(verify)/__tests__/verify-email.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// apps/mobile/app/(verify)/__tests__/verify-email.test.tsx
import { render, screen, fireEvent } from "@testing-library/react-native";
import VerifyEmailScreen from "../verify-email";

const signOut = jest.fn();
jest.mock("../../../src/auth/useAuth", () => ({ useAuth: () => ({ signOut }) }));

it("shows verification guidance and a sign-out action", () => {
  render(<VerifyEmailScreen />);
  expect(screen.getByText(/verify your email/i)).toBeOnTheScreen();
  fireEvent.press(screen.getByText(/use a different account/i));
  expect(signOut).toHaveBeenCalled();
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @karehan/mobile test verify-email`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the screen**

```tsx
// apps/mobile/app/(verify)/verify-email.tsx
import { Screen, Text, Button } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";

export default function VerifyEmailScreen() {
  const { signOut } = useAuth();
  return (
    <Screen>
      <Text style={{ fontSize: 22, fontWeight: "800" }}>Verify your email</Text>
      <Text style={{ color: "#6b7280" }}>
        We sent you a confirmation link. Open it on this device, then reopen the app.
      </Text>
      <Button label="Use a different account" accent="seeker" onPress={signOut} />
    </Screen>
  );
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @karehan/mobile test verify-email`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "apps/mobile/app/(verify)/verify-email.tsx" "apps/mobile/app/(verify)/__tests__/verify-email.test.tsx"
git commit -m "feat(mobile): add verify-email screen"
```

---

### Task 25: Google & Apple social sign-in

**Files:**
- Modify: `apps/mobile/src/auth/AuthProvider.tsx` (add `signInWithGoogle`, `signInWithApple`)
- Create: `apps/mobile/src/auth/socialSignIn.ts`
- Modify: `apps/mobile/app/(auth)/sign-up.tsx` and `login.tsx` (add social buttons)
- Test: `apps/mobile/src/auth/__tests__/socialSignIn.test.ts`

> Uses Expo AuthSession OAuth with Supabase. Apple Sign-In is required by Apple whenever Google is offered.

- [ ] **Step 1: Add deps**

Run: `pnpm --filter @karehan/mobile add expo-auth-session expo-web-browser expo-apple-authentication`
Expected: deps added.

- [ ] **Step 2: Write the failing test (provider mapping is pure)**

```ts
// apps/mobile/src/auth/__tests__/socialSignIn.test.ts
import { oauthProviderFor } from "../socialSignIn";

it("maps buttons to supabase providers", () => {
  expect(oauthProviderFor("google")).toBe("google");
  expect(oauthProviderFor("apple")).toBe("apple");
});
```

- [ ] **Step 3: Run to verify it fails**

Run: `pnpm --filter @karehan/mobile test socialSignIn`
Expected: FAIL — module not found.

- [ ] **Step 4: Implement the helper**

```ts
// apps/mobile/src/auth/socialSignIn.ts
export type SocialButton = "google" | "apple";
export function oauthProviderFor(b: SocialButton): "google" | "apple" {
  return b;
}
```

- [ ] **Step 5: Run to verify it passes**

Run: `pnpm --filter @karehan/mobile test socialSignIn`
Expected: PASS.

- [ ] **Step 6: Wire OAuth into AuthProvider**

Add to the `AuthValue` type: `signInWithOAuth: (b: SocialButton, role?: SignupRole) => Promise<{ error?: string }>;` and implement using `supabase.auth.signInWithOAuth` with an Expo redirect:

```ts
// add imports at top of AuthProvider.tsx
import * as WebBrowser from "expo-web-browser";
import { makeRedirectUri } from "expo-auth-session";
import { oauthProviderFor, type SocialButton } from "./socialSignIn";

// inside the value object:
signInWithOAuth: async (b: SocialButton, role?: SignupRole) => {
  const redirectTo = makeRedirectUri({ scheme: "karehan" });
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: oauthProviderFor(b),
    options: { redirectTo, skipBrowserRedirect: true, queryParams: role ? { role } : undefined },
  });
  if (error) return { error: error.message };
  if (data?.url) await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  return {};
},
```

Add `"scheme": "karehan"` to `apps/mobile/app.json` under `expo`.

- [ ] **Step 7: Add social buttons to sign-up and login**

In both `sign-up.tsx` and `login.tsx`, add below the primary button (on sign-up pass the chosen `role`):

```tsx
<Button label="Continue with Google" accent="seeker" onPress={() => useAuth().signInWithOAuth("google", role)} />
<Button label="Continue with Apple" accent="employer" onPress={() => useAuth().signInWithOAuth("apple", role)} />
```

(In `login.tsx` omit the `role` argument.)

- [ ] **Step 8: Typecheck + test**

Run: `pnpm --filter @karehan/mobile typecheck && pnpm --filter @karehan/mobile test`
Expected: pass. (Live OAuth requires provider keys — see Dependencies; verified manually on device once keys exist.)

- [ ] **Step 9: Commit**

```bash
git add apps/mobile
git commit -m "feat(mobile): add Google and Apple social sign-in"
```

---

# Phase F — Navigation shells

### Task 26: Notification bell + shared header

**Files:**
- Create: `apps/mobile/src/ui/NotificationBell.tsx`
- Test: `apps/mobile/src/ui/__tests__/NotificationBell.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// apps/mobile/src/ui/__tests__/NotificationBell.test.tsx
import { render, screen } from "@testing-library/react-native";
import { NotificationBell } from "../NotificationBell";

it("renders an accessible bell with unread count", () => {
  render(<NotificationBell unread={3} />);
  expect(screen.getByLabelText("Notifications, 3 unread")).toBeOnTheScreen();
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @karehan/mobile test NotificationBell`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the component**

```tsx
// apps/mobile/src/ui/NotificationBell.tsx
import { View } from "react-native";
import { Text } from "./Text";

export function NotificationBell({ unread = 0 }: { unread?: number }) {
  return (
    <View accessibilityRole="button" accessibilityLabel={`Notifications, ${unread} unread`}>
      <Text style={{ fontSize: 18 }}>🔔{unread > 0 ? ` ${unread}` : ""}</Text>
    </View>
  );
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @karehan/mobile test NotificationBell`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/ui/NotificationBell.tsx apps/mobile/src/ui/__tests__/NotificationBell.test.tsx
git commit -m "feat(mobile): add notification bell placeholder"
```

---

### Task 27: Seeker tab shell

**Files:**
- Create: `apps/mobile/app/(seeker)/_layout.tsx`, `jobs.tsx`, `saved.tsx`, `applications.tsx`, `profile.tsx`

- [ ] **Step 1: Create the tab layout**

```tsx
// apps/mobile/app/(seeker)/_layout.tsx
import { Tabs } from "expo-router";
import { NotificationBell } from "../../src/ui/NotificationBell";

export default function SeekerLayout() {
  return (
    <Tabs screenOptions={{ headerRight: () => <NotificationBell unread={0} /> }}>
      <Tabs.Screen name="jobs" options={{ title: "Jobs" }} />
      <Tabs.Screen name="saved" options={{ title: "Saved" }} />
      <Tabs.Screen name="applications" options={{ title: "Applications" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
```

- [ ] **Step 2: Create the four placeholder screens**

Each file follows this shape (substitute the title):

```tsx
// apps/mobile/app/(seeker)/jobs.tsx
import { Screen, Text } from "../../src/ui";
export default function Jobs() {
  return <Screen><Text style={{ fontWeight: "800", fontSize: 20 }}>Jobs</Text><Text>Coming soon.</Text></Screen>;
}
```

Repeat for `saved.tsx` ("Saved"), `applications.tsx` ("Applications"), `profile.tsx` ("Profile").

- [ ] **Step 3: Typecheck**

Run: `pnpm --filter @karehan/mobile typecheck`
Expected: passes.

- [ ] **Step 4: Commit**

```bash
git add "apps/mobile/app/(seeker)"
git commit -m "feat(mobile): add seeker tab shell"
```

---

### Task 28: Employer tab shell

**Files:**
- Create: `apps/mobile/app/(employer)/_layout.tsx`, `dashboard.tsx`, `jobs.tsx`, `applicants.tsx`, `profile.tsx`

- [ ] **Step 1: Create the tab layout**

```tsx
// apps/mobile/app/(employer)/_layout.tsx
import { Tabs } from "expo-router";
import { NotificationBell } from "../../src/ui/NotificationBell";

export default function EmployerLayout() {
  return (
    <Tabs screenOptions={{ headerRight: () => <NotificationBell unread={0} /> }}>
      <Tabs.Screen name="dashboard" options={{ title: "Dashboard" }} />
      <Tabs.Screen name="jobs" options={{ title: "My Jobs" }} />
      <Tabs.Screen name="applicants" options={{ title: "Applicants" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
```

- [ ] **Step 2: Create the four placeholder screens**

Use the same shape as Task 27 Step 2, substituting titles: `dashboard.tsx` ("Dashboard"), `jobs.tsx` ("My Jobs"), `applicants.tsx` ("Applicants"), `profile.tsx` ("Profile").

- [ ] **Step 3: Typecheck**

Run: `pnpm --filter @karehan/mobile typecheck`
Expected: passes.

- [ ] **Step 4: Commit**

```bash
git add "apps/mobile/app/(employer)"
git commit -m "feat(mobile): add employer tab shell"
```

---

# Phase G — Integration & green build

### Task 29: Full suite green + manual smoke checklist

**Files:** none (verification task)

- [ ] **Step 1: Run the whole workspace suite**

Run: `pnpm -r typecheck && pnpm -r lint && pnpm -r test`
Expected: all green.

- [ ] **Step 2: Run the DB integration tests against the local stack**

Run (with `supabase start` running and env exported as in Task 16):
```bash
pnpm --filter @karehan/db-tests test:integration
```
Expected: PASS.

- [ ] **Step 3: Manual smoke (device/simulator) — record results**

With `.env` pointed at local Supabase and `pnpm --filter @karehan/mobile start`:
- [ ] First launch shows role selection.
- [ ] Sign up as seeker (email) → lands on verify-email; confirm via the Inbucket link at the URL printed by `supabase start` → reopen → seeker tabs appear.
- [ ] Sign up as employer → employer tabs appear after verification.
- [ ] Log out → log back in → correct tabs.
- [ ] Forgot-password sends a reset email (visible in Inbucket).

- [ ] **Step 4: Commit any fixes found during smoke**

```bash
git add -A
git commit -m "fix(mobile): address foundation smoke-test findings"
```

---

## Self-review (completed by plan author)

**Spec coverage check** — every spec requirement maps to a task:

| Spec item | Task(s) |
|-----------|---------|
| Monorepo skeleton | 1, 2, 4, 6 |
| Shared types/zod/client | 2, 3, 15 |
| Design system from brand assets | 8, 9 (placeholder tokens; brand swap is one file) |
| Supabase identity model (profiles + extensions) | 10, 11 |
| Signup creates profile rows | 12 |
| Row-Level Security | 13, 16 |
| Storage buckets | 14 |
| Role selection | 20 |
| Email/password signup | 21 |
| Email verification | 24 |
| Login | 22 |
| Password reset | 23 |
| Google + Apple sign-in (Apple required) | 25 |
| Session + route guarding | 18, 19 |
| Seeker/employer nav shells | 27, 28 |
| Notifications bell placeholder | 26 |
| Account deletion (GDPR/GCC) | 18 (RPC + migration 0006) |
| CI (lint/typecheck/test) | 7 |
| TDD throughout | every code task |

**Notes / known follow-ups (not gaps — deferred by the spec):**
- Onboarding walkthrough: deferred per spec.
- Live OAuth + push + payments: provider keys are a listed dependency; OAuth logic is tested at the pure layer and verified manually once keys exist.
- Production email-confirmation stays ON (Supabase dashboard); local dev disables it for tests (Task 16 Step 3).
