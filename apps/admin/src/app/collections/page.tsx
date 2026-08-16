import { AdminWorkspace } from "../page";

export default async function CollectionsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return <AdminWorkspace activeTab="collections" searchParams={searchParams} />;
}