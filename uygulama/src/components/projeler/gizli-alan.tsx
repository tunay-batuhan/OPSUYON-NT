/** Filtre formuna gizli alan (eski: <input type="hidden" name value> NavForm/FilterBar içinde). */
import { useEffect } from "react";
import { useFilterForm } from "~/components/filter-form";

export function GizliAlan({ name, value }: { name: string; value: string }) {
  const form = useFilterForm();
  useEffect(() => form?.set(name, value), [form, name, value]);
  return null;
}
