import { jobCompanyLabel } from "../job-company";

describe("jobCompanyLabel", () => {
  it("shows the employer for an ordinary job", () => {
    expect(jobCompanyLabel({ companyName: "Acme", isConfidential: false })).toBe("Acme");
    expect(jobCompanyLabel({ companyName: " Acme " })).toBe("Acme");
    expect(jobCompanyLabel({ companyName: null })).toBeNull();
  });

  it("names the agency, never the client, for a confidential job", () => {
    expect(jobCompanyLabel({ companyName: "Triovate", isConfidential: true })).toBe("Client of Triovate");
    expect(jobCompanyLabel({ companyName: "Triovate", isConfidential: true }, "ar")).toBe("عميل لدى Triovate");
  });

  it("still says confidential when the agency has no name", () => {
    expect(jobCompanyLabel({ companyName: "", isConfidential: true })).toBe("Confidential client");
    expect(jobCompanyLabel({ companyName: null, isConfidential: true }, "ar")).toBe("عميل سرّي");
  });
});
