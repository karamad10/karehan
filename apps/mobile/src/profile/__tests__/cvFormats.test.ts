import { CV_FORMATS, cvExtensionFor } from "../storage";

// The rules under test are pure; the module they live in pulls in
// react-native-blob-util and the Supabase client at import time.
jest.mock("react-native-blob-util", () => ({ default: {}, config: () => ({}) }));
jest.mock("../../lib/supabase", () => ({ supabase: {} }));

describe("CV formats", () => {
  it("accepts the formats a Gulf candidate actually has", () => {
    expect(CV_FORMATS.map((f) => f.ext)).toEqual(["pdf", "doc", "docx", "odt", "rtf", "txt"]);
  });

  // iOS and Android disagree about which RTF spelling they report, and a CV
  // turned away over a MIME alias is an application lost.
  it("accepts either spelling of RTF", () => {
    expect(cvExtensionFor("resume.rtf", undefined)).toBe("rtf");
    expect(cvExtensionFor("download", "application/rtf")).toBe("rtf");
    expect(cvExtensionFor("download", "text/rtf")).toBe("rtf");
  });

  it("accepts OpenDocument and plain text", () => {
    expect(cvExtensionFor("cv.odt", undefined)).toBe("odt");
    expect(cvExtensionFor("download", "application/vnd.oasis.opendocument.text")).toBe("odt");
    expect(cvExtensionFor("cv.txt", undefined)).toBe("txt");
  });

  it("reads the extension from the filename", () => {
    expect(cvExtensionFor("Huda Jaber CV.DOCX", undefined)).toBe("docx");
    expect(cvExtensionFor("cv.pdf", undefined)).toBe("pdf");
  });

  // Android document providers routinely hand back an empty or generic mime
  // type, which is why the name is checked first.
  it("falls back to the mime type when the name says nothing", () => {
    expect(cvExtensionFor("download", "application/msword")).toBe("doc");
  });

  it("refuses anything else, so the bucket never has to", () => {
    expect(cvExtensionFor("holiday.jpg", "image/jpeg")).toBeNull();
    expect(cvExtensionFor(undefined, undefined)).toBeNull();
  });

  // .docx and .doc share a prefix; matching on ".doc" alone would store a
  // .docx under the wrong extension and hand the viewer an unreadable file.
  it("does not mistake a .docx for a .doc", () => {
    expect(cvExtensionFor("resume.docx", undefined)).toBe("docx");
  });
});
