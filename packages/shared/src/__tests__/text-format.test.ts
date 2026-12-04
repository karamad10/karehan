import { formatCityCountry, formatHeadline, formatJobTitle, formatLocation } from "../text-format";

describe("formatJobTitle", () => {
  it.each([
    ["Chro", "CHRO"],
    ["chro ", "CHRO"],
    ["senior manager accountant", "Senior Manager Accountant"],
    ["Senior manager accountant", "Senior Manager Accountant"],
    ["head of hr", "Head of HR"],
    ["VP of sales & marketing", "VP of Sales & Marketing"],
    ["SENIOR HR BUSINESS PARTNER", "Senior HR Business Partner"],
    ["ios developer", "iOS Developer"],
    ["Finance/accounts manager", "Finance/Accounts Manager"],
    ["Group Chief People & Transformation Officer", "Group Chief People & Transformation Officer"],
    ["McKinsey alumni consultant", "McKinsey Alumni Consultant"],
    ["of counsel", "Of Counsel"],
  ])("%s → %s", (input, expected) => {
    expect(formatJobTitle(input)).toBe(expected);
  });

  it("leaves Arabic and empty values alone", () => {
    expect(formatJobTitle("مدير الموارد البشرية")).toBe("مدير الموارد البشرية");
    expect(formatJobTitle(null)).toBe("");
    expect(formatJobTitle("   ")).toBe("");
  });
});

describe("formatLocation", () => {
  it.each([
    ["Dubai, United Arab Emirates", "Dubai, UAE"],
    ["Dubai, UAE", "Dubai, UAE"],
    ["Dubai , U.A.E.", "Dubai, UAE"],
    ["Riyadh, Kingdom of Saudi Arabia", "Riyadh, Saudi Arabia"],
    ["Jeddah, KSA", "Jeddah, Saudi Arabia"],
    ["Damascus, Syrian Arab Republic", "Damascus, Syria"],
    [", United Arab Emirates", "UAE"],
  ])("%s → %s", (input, expected) => {
    expect(formatLocation(input)).toBe(expected);
  });
});

describe("formatHeadline", () => {
  it("fixes acronyms and the first letter only", () => {
    expect(formatHeadline("Chro ")).toBe("CHRO");
    expect(formatHeadline("operational risk manager looking for something")).toBe("Operational risk manager looking for something");
    expect(formatHeadline("hr leader, ex-ceo")).toBe("HR leader, ex-CEO");
    expect(formatHeadline("it is great")).toBe("It is great");
  });
});

describe("formatCityCountry", () => {
  it("does not repeat the country", () => {
    expect(formatCityCountry("Dubai, UAE", "United Arab Emirates")).toBe("Dubai, UAE");
    expect(formatCityCountry("Dubai", "United Arab Emirates")).toBe("Dubai, UAE");
    expect(formatCityCountry("", "Syria")).toBe("Syria");
    expect(formatCityCountry("Amsterdam ", null)).toBe("Amsterdam");
  });
});
