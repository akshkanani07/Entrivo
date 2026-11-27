import { notFound } from "next/navigation";
import { StyleGuideClient } from "@/components/ui/StyleGuideClient";

export default function StyleGuidePage() {
  if (process.env.NODE_ENV === "production") notFound();

  return <StyleGuideClient />;
}
