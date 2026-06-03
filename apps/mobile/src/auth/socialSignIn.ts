export type SocialButton = "google" | "apple";

export function oauthProviderFor(b: SocialButton): "google" | "apple" {
  return b;
}
