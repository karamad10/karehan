import type { ReactElement, ReactNode } from "react";
import { render, type RenderOptions } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider } from "../src/theme/ThemeProvider";
import { MockAuthProvider, createMockAuthValue, type MockAuthValue } from "./auth";

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

export function renderWithProviders(
  ui: ReactElement,
  options: RenderOptions & {
    auth?: Partial<MockAuthValue>;
    queryClient?: QueryClient;
  } = {}
) {
  const { auth, queryClient = createTestQueryClient(), wrapper: ExistingWrapper, ...renderOptions } = options;
  const authValue = createMockAuthValue(auth);

  function Wrapper({ children }: { children: ReactNode }) {
    const content = ExistingWrapper ? <ExistingWrapper>{children}</ExistingWrapper> : children;
    return (
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <MockAuthProvider value={authValue}>{content}</MockAuthProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    );
  }

  return {
    auth: authValue,
    queryClient,
    ...render(ui, { wrapper: Wrapper, ...renderOptions }),
  };
}
