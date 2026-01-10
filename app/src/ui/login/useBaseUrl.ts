import { Capacitor } from "@capacitor/core";

export function getBaseAppUrl() {
  return Capacitor.getPlatform() === "web" ? window.location.origin : "capacitor://localhost";
}
