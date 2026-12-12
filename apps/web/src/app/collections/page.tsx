import { redirect } from "next/navigation";

// The collections list lives on the homepage now.
export default function CollectionsPage() {
  redirect("/#collections");
}
