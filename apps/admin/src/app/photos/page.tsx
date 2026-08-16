import { AdminWorkspace } from "../page";

export default async function PhotosPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return <AdminWorkspace activeTab="photos" searchParams={searchParams} />;
}