import { placeholderIssue } from "../placeholder-text";
import { companyDetailsSchema } from "../profile-validation";

describe("placeholderIssue", () => {
  it.each(["Yes", "yes ", "Dddsd", "test", "x", "123", "asdf", "N/A"])("rejects %p", (v) => {
    expect(placeholderIssue(v)).not.toBeNull();
  });

  it.each(["Rasm Studio", "Triovate", "IBM", "شركة الأمل", "3M", "Booking.com", "Al Ghurair", "AAA Corp"])("accepts %p", (v) => {
    expect(placeholderIssue(v)).toBeNull();
  });

  it("is enforced by the company details schema", () => {
    expect(companyDetailsSchema.safeParse({ company_name: "Yes" }).success).toBe(false);
    expect(companyDetailsSchema.safeParse({ company_name: "Rasm Studio" }).success).toBe(true);
  });
});
