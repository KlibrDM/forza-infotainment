import { CalendarDays, Camera, CarFront, LayoutGrid, Phone } from "lucide-react";

import { PlaceholderScreen } from "@/features/screens/components/PlaceholderScreen";

export function VehicleScreen() {
  return <PlaceholderScreen icon={CarFront} title="Vehicle" description="Car controls and tuning details will live here." />;
}

export function PhoneScreen() {
  return <PlaceholderScreen icon={Phone} title="Phone" description="Calls and contacts are coming soon." />;
}

export function CalendarScreen() {
  return <PlaceholderScreen icon={CalendarDays} title="Calendar" description="Events and festival schedule are coming soon." />;
}

export function CameraScreen() {
  return <PlaceholderScreen icon={Camera} title="Camera" description="Camera views are coming soon." />;
}

export function AppsScreen() {
  return <PlaceholderScreen icon={LayoutGrid} title="Apps" description="More apps are coming soon." />;
}
