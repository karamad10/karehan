// On the web build we are always on the client, so return the client value directly.
export function useClientOnlyValue<S, C>(_server: S, client: C): S | C {
  return client;
}
