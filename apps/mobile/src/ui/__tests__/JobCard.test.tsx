import { render, screen, fireEvent } from "@testing-library/react-native";
import { JobCard } from "../JobCard";
import { inArabic } from "../../i18n/testing";
const job = { id:"1", title:"React Native Engineer", location_text:"Dubai", employment_type:"full_time", location_mode:"remote", salary_min:25000, salary_max:35000, salary_currency:"AED", is_featured:true, created_at:new Date().toISOString() };
it("renders title + featured and fires onPress + onBookmark", () => {
  const onPress = jest.fn(), onBookmark = jest.fn();
  render(<JobCard job={job as any} company={{ name: "Careem" }} bookmarked={false} onPress={onPress} onBookmark={onBookmark} />);
  expect(screen.getByText("React Native Engineer")).toBeOnTheScreen();
  expect(screen.getByText(/Featured/i)).toBeOnTheScreen();
  fireEvent.press(screen.getByText("React Native Engineer")); expect(onPress).toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText("Save job")); expect(onBookmark).toHaveBeenCalled();
});

it("renders work mode and type in Arabic, never as raw enum values", () => {
  render(
    inArabic(
      <JobCard job={{ ...job, location_mode: "on_site" } as any} company={{ name: "Careem" }} bookmarked={false} onPress={jest.fn()} onBookmark={jest.fn()} />,
    ),
  );
  expect(screen.queryByText(/on_site|full_time|on site|full time/i)).toBeNull();
  expect(screen.getByText(/في الموقع/)).toBeOnTheScreen();
  expect(screen.getByText(/دوام كامل/)).toBeOnTheScreen();
});

it("gives the salary its own untruncated line, with grouped digits", () => {
  render(<JobCard job={job as any} company={{ name: "Careem" }} bookmarked={false} onPress={jest.fn()} onBookmark={jest.fn()} />);
  const salary = screen.getByText("AED 25,000–35,000");
  expect(salary.props.numberOfLines).toBeUndefined();
});

it("shows one Featured chip when both the listing and its employer are featured", () => {
  render(<JobCard job={job as any} company={{ name: "Careem", isFeaturedEmployer: true }} bookmarked={false} onPress={jest.fn()} onBookmark={jest.fn()} />);
  expect(screen.getAllByText("Featured")).toHaveLength(1);
});
