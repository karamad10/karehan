import { render } from "@testing-library/react-native";
import { Button, Text, TextInput, View } from "react-native";
import { expectVisibleText, pressByText, typeByLabel } from "../forms";

describe("mobile form test helpers", () => {
  it("types into labelled inputs", () => {
    const onChangeText = jest.fn();

    render(<TextInput accessibilityLabel="Email" value="" onChangeText={onChangeText} />);
    typeByLabel("Email", "person@example.com");

    expect(onChangeText).toHaveBeenCalledWith("person@example.com");
  });

  it("presses buttons by visible text", () => {
    const onPress = jest.fn();

    render(<Button title="Continue" onPress={onPress} />);
    pressByText("Continue");

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("asserts visible text", () => {
    render(<View><Text>Ready</Text></View>);

    expectVisibleText("Ready");
  });
});
