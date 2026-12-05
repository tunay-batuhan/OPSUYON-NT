import type { Metadata } from "next";
import { loadRolListesi } from "@/lib/loaders/merkez";
import { RoleListPage } from "../role-pages";

export const metadata: Metadata = { title: "Müşteri rolleri" };

export default async function Page() {
  return <RoleListPage data={await loadRolListesi("customer")} />;
}
