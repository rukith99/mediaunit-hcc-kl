import type { Metadata } from "next";
import { SupportersView } from "@/components/lab/supporters-view";

export const metadata: Metadata = {
  title: "Thanks for your generous support · Crusaders' Media Unit",
  description:
    "Everyone who helped equip the Crusaders' Media Unit at Holy Cross College, Kalutara.",
};

export default function SupportersPage() {
  return <SupportersView />;
}
