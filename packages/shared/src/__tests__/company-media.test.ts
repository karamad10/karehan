import { isSupportedVideoUrl, toEmbedUrl, slugify, isValidSlug } from "../company-media";

it("accepts YouTube and Vimeo over https only", () => {
  expect(isSupportedVideoUrl("https://www.youtube.com/watch?v=abc123")).toBe(true);
  expect(isSupportedVideoUrl("https://youtu.be/abc123")).toBe(true);
  expect(isSupportedVideoUrl("https://vimeo.com/12345")).toBe(true);
  expect(isSupportedVideoUrl("http://www.youtube.com/watch?v=abc")).toBe(false);
  expect(isSupportedVideoUrl("https://evil.example.com/video")).toBe(false);
  expect(isSupportedVideoUrl("not a url")).toBe(false);
});

it("does not accept a lookalike host", () => {
  expect(isSupportedVideoUrl("https://youtube.com.evil.test/watch?v=a")).toBe(false);
  expect(isSupportedVideoUrl("https://notvimeo.com/12345")).toBe(false);
});

it("normalizes watch links to embeddable ones", () => {
  expect(toEmbedUrl("https://www.youtube.com/watch?v=abc123")).toBe("https://www.youtube.com/embed/abc123");
  expect(toEmbedUrl("https://youtu.be/abc123")).toBe("https://www.youtube.com/embed/abc123");
  expect(toEmbedUrl("https://vimeo.com/12345")).toBe("https://player.vimeo.com/video/12345");
});

it("returns null rather than embedding something unrecognised", () => {
  expect(toEmbedUrl("https://evil.example.com/x")).toBeNull();
  expect(toEmbedUrl("https://www.youtube.com/")).toBeNull();
  expect(toEmbedUrl("https://vimeo.com/notanumber")).toBeNull();
});

it("builds slugs the database constraint will accept", () => {
  expect(slugify("Acme Recruiting L.L.C")).toBe("acme-recruiting-l-l-c");
  expect(slugify("  Multiple   Spaces  ")).toBe("multiple-spaces");
  expect(isValidSlug(slugify("Acme Recruiting"))).toBe(true);
});

it("rejects reserved and malformed slugs", () => {
  expect(isValidSlug("admin")).toBe(false);
  expect(isValidSlug("jobs")).toBe(false);
  expect(isValidSlug("-leading")).toBe(false);
  expect(isValidSlug("trailing-")).toBe(false);
  expect(isValidSlug("a")).toBe(false);
  expect(isValidSlug("Has Capitals")).toBe(false);
});
