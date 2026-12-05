/**
 * Filtre formu (eski panelde GET <form> / NavForm): alanlar değerlerini buraya yazar, gönderim adresi
 * `<action>?<alan>=<değer>&…` olur (boş alanlar dahil, alan sırasıyla; next/form ile aynı). Uygulama içinde gezinir.
 */
import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from "react";
import { router, type Href } from "expo-router";

type FilterForm = { set: (name: string, value: string) => void; submit: () => void };
const Ctx = createContext<FilterForm | null>(null);

export const useFilterForm = () => useContext(Ctx);

export function FilterForm({ action, children }: { action: string; children: ReactNode }) {
  // alan sırası korunur (Map ekleme sırası = ilk yazılış sırası = çizim sırası)
  const values = useRef(new Map<string, string>());
  const set = useCallback((name: string, value: string) => {
    values.current.set(name, value);
  }, []);
  const submit = useCallback(() => {
    const sp = new URLSearchParams();
    for (const [k, v] of values.current) sp.append(k, v);
    const qs = sp.toString();
    router.push(`${action}${qs ? `?${qs}` : ""}` as Href);
  }, [action]);
  const value = useMemo(() => ({ set, submit }), [set, submit]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
