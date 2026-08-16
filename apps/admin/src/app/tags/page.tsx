import { AdminWorkspace } from "../page";

export default async function TagsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return <AdminWorkspace activeTab="tags" searchParams={searchParams} />;
}