import { render, screen } from "@testing-library/react-native";
import { Text, Display } from "../Text";
import { I18nContext } from "../../i18n/I18nProvider";

const arabic = {
  language: "ar" as const,
  isRTL: true,
  setLanguage: async () => {},
  t: (key: string) => (key === "View" ? "عرض" : key),
};

function withArabic(node: React.ReactElement) {
  return <I18nContext.Provider value={arabic}>{node}</I18nContext.Provider>;
}

it("translates static string children", () => {
  render(withArabic(<Text>View</Text>));
  expect(screen.getByText("عرض")).toBeTruthy();
});

it("does not translate Text children marked raw (dynamic data)", () => {
  render(withArabic(<Text raw>View</Text>));
  expect(screen.getByText("View")).toBeTruthy();
});

it("does not translate Display children marked raw", () => {
  render(withArabic(<Display raw>View</Display>));
  expect(screen.getByText("View")).toBeTruthy();
});
