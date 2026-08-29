import {
  ASSESSMENT_KINDS, assessmentKindLabel, assessmentStatusLabel, buildLaunchUrl,
} from "../assessments";

it("covers the spec's four assessment types", () => {
  expect(ASSESSMENT_KINDS).toEqual(["psychometric", "technical", "english", "video"]);
  expect(assessmentKindLabel("english")).toBe("English Language Test");
  expect(assessmentStatusLabel("started")).toBe("In progress");
});

it("substitutes the assessment id into the provider's URL", () => {
  expect(buildLaunchUrl("https://vendor.test/take/{token}", "abc-123"))
    .toBe("https://vendor.test/take/abc-123");
});

it("passes a template through unchanged when it has no placeholder", () => {
  expect(buildLaunchUrl("https://vendor.test/take", "abc")).toBe("https://vendor.test/take");
});

it("refuses to open a non-https template", () => {
  expect(buildLaunchUrl("http://vendor.test/take/{token}", "abc")).toBeNull();
  expect(buildLaunchUrl("javascript:alert(1)", "abc")).toBeNull();
});

it("escapes the id so it cannot break out of the URL", () => {
  expect(buildLaunchUrl("https://vendor.test/{token}", "a/b?c=d"))
    .toBe("https://vendor.test/a%2Fb%3Fc%3Dd");
});
