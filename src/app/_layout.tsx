import { Stack } from "expo-router/stack";
import { StatusBar } from "expo-status-bar";
export default function Layout() { return <><StatusBar style="light" /><Stack screenOptions={{ headerStyle: { backgroundColor: "#080a12" }, headerTintColor: "#f7f7ff", headerShadowVisible: false }}><Stack.Screen name="index" options={{ title: "LED Controller" }} /></Stack></>; }
