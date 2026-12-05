import { useCallback, useEffect, useRef, useState } from "react";
import { BulunamadiHatasi, Yonlendirme, veri, type Params } from "./api";
import { git } from "./gezinme";

export type VeriDurumu<T> = {
  data: T | undefined;
  loading: boolean;
  notFound: boolean;
  error: string | null;
  /** Eylemden sonra yeniden yükle (eski paneldeki revalidatePath karşılığı). */
  reload: () => Promise<void>;
};

/** Ekran verisini yükler; loader yönlendirirse oraya gider (eski paneldeki redirect() ile aynı). */
export function useVeri<T>(ekran: string | null, params: Params = {}): VeriDurumu<T> {
  const key = ekran ? `${ekran}?${JSON.stringify(params)}` : null;
  // dataKey: verinin hangi adres/parametreye ait olduğu. Parametre değişince (süzgeç, sayfa, başka kayıt) eski veri
  // gösterilmez, iskelet görünür; eski paneldeki loading.tsx gibi. Aynı adreste reload() ise veriyi yerinde tutar.
  const [state, setState] = useState<Omit<VeriDurumu<T>, "reload"> & { dataKey: string | null }>({ data: undefined, loading: true, notFound: false, error: null, dataKey: null });
  const latest = useRef(key);
  latest.current = key;

  const load = useCallback(async () => {
    if (!ekran) return;
    const myKey = key;
    try {
      const data = await veri<T>(ekran, params);
      if (latest.current === myKey) setState({ data, loading: false, notFound: false, error: null, dataKey: myKey });
    } catch (e) {
      if (latest.current !== myKey) return;
      if (e instanceof Yonlendirme) return git(e.yol);
      if (e instanceof BulunamadiHatasi) return setState({ data: undefined, loading: false, notFound: true, error: null, dataKey: myKey });
      setState({ data: undefined, loading: false, notFound: false, error: e instanceof Error ? e.message : String(e), dataKey: myKey });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    setState((s) => ({ ...s, loading: true }));
    void load();
  }, [load]);

  const { dataKey, ...rest } = state;
  if (dataKey !== key) return { data: undefined, loading: true, notFound: false, error: null, reload: load };
  return { ...rest, reload: load };
}
