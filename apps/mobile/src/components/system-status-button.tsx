import { Alert, Linking } from "react-native";
import { systemStatusUrl } from "../api";
import { Button } from "./ui";

async function openStatus() {
  try {
    await Linking.openURL(systemStatusUrl());
  } catch {
    Alert.alert("Unable to open system status", "Open estatedesk.co.ke/status in your browser.");
  }
}

export function SystemStatusButton() {
  return <Button label="System status" icon="activity" onPress={() => void openStatus()} secondary />;
}
