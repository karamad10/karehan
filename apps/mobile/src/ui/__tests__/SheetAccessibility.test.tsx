import { render, screen, fireEvent } from "@testing-library/react-native";
import { Sheet } from "../Sheet";
import { SearchSelectModal } from "../SearchSelectModal";
import { CountryPickerModal } from "../CountryPickerModal";

// A Pressable is an accessibility element by default. As the sheet's backdrop
// or panel it folded everything inside into one element, so VoiceOver (and the
// end-to-end tests) could not reach a single option. Both must opt out.
function expectTapAreasNotFolded() {
  expect(screen.getByTestId("sheet-backdrop").props.accessible).toBe(false);
  expect(screen.getByTestId("sheet-panel").props.accessible).toBe(false);
}

it("Sheet: each action is reachable on its own", () => {
  const onPress = jest.fn();
  render(<Sheet visible onClose={jest.fn()} title="Photo" actions={[{ label: "Take photo", onPress }]} />);
  expectTapAreasNotFolded();
  expect(screen.getByText("Take photo")).toBeOnTheScreen();
});

it("SearchSelectModal: each option is reachable on its own and can be picked", () => {
  const onSelect = jest.fn();
  render(
    <SearchSelectModal
      visible
      onClose={jest.fn()}
      title="Category"
      options={[{ value: "Engineering", label: "Engineering" }, { value: "Design", label: "Design" }]}
      onSelect={onSelect}
    />,
  );
  expectTapAreasNotFolded();
  fireEvent.press(screen.getByText("Design"));
  expect(onSelect).toHaveBeenCalledWith("Design");
});

it("CountryPickerModal: the list is not folded into the backdrop", () => {
  render(<CountryPickerModal visible onClose={jest.fn()} onSelect={jest.fn()} />);
  expectTapAreasNotFolded();
});
