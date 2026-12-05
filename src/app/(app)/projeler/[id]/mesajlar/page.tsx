import { loadProjectMessages } from "@/lib/loaders/projeler";

export default async function ProjectMessages({ params }: PageProps<"/projeler/[id]/mesajlar">) {
  const { id } = await params;
  return loadProjectMessages({ params: [id], searchParams: new URLSearchParams() });
}
