import { render, screen, fireEvent } from "@testing-library/react-native";
import { JobCard } from "../JobCard";
const job = { id:"1", title:"React Native Engineer", location_text:"Dubai", employment_type:"full_time", location_mode:"remote", salary_min:25000, salary_max:35000, salary_currency:"AED", is_featured:true, created_at:new Date().toISOString() };
it("renders title + featured and fires onPress + onBookmark", () => {
  const onPress = jest.fn(), onBookmark = jest.fn();
  render(<JobCard job={job as any} company={{ name: "Careem" }} bookmarked={false} onPress={onPress} onBookmark={onBookmark} />);
  expect(screen.getByText("React Native Engineer")).toBeOnTheScreen();
  expect(screen.getByText(/Featured/i)).toBeOnTheScreen();
  fireEvent.press(screen.getByText("React Native Engineer")); expect(onPress).toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText("Save job")); expect(onBookmark).toHaveBeenCalled();
});
