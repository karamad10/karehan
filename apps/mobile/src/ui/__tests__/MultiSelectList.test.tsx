import { fireEvent, render, screen } from "@testing-library/react-native";
import { MultiSelectList, SingleSelectList } from "../MultiSelectList";

const options = [
  { value: "remote", label: "Remote", description: "Work from anywhere" },
  { value: "hybrid", label: "Hybrid", description: "Remote and office work" },
];

it("adds another option without replacing the current selection", () => {
  const onChange = jest.fn();
  render(
    <MultiSelectList
      options={options}
      selected={["remote"]}
      onChange={onChange}
    />,
  );

  expect(screen.getByRole("checkbox", { name: "Remote" }).props.accessibilityState).toEqual({ checked: true });
  expect(screen.getByRole("checkbox", { name: "Hybrid" }).props.accessibilityState).toEqual({ checked: false });

  fireEvent.press(screen.getByRole("checkbox", { name: "Hybrid" }));
  expect(onChange).toHaveBeenCalledWith(["remote", "hybrid"]);
});

it("clears all selected options from the menu header", () => {
  const onChange = jest.fn();
  render(
    <MultiSelectList
      options={options}
      selected={["remote", "hybrid"]}
      onChange={onChange}
    />,
  );

  fireEvent.press(screen.getByText(/2 selected.*clear/i));
  expect(onChange).toHaveBeenCalledWith([]);
});

it("keeps range-style lists single choice", () => {
  const onSelect = jest.fn();
  render(
    <SingleSelectList
      options={options}
      selected="remote"
      onSelect={onSelect}
    />,
  );

  expect(screen.getByRole("radio", { name: "Remote" }).props.accessibilityState).toEqual({ selected: true });
  fireEvent.press(screen.getByRole("radio", { name: "Hybrid" }));
  expect(onSelect).toHaveBeenCalledWith("hybrid");
});
