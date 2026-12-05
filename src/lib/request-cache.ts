import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { cache as reactCache } from "react";

/**
 * React `cache()` yalnız sunucu bileşeni çiziminde çalışır; route handler'da (ör. /api/v1/veri köprüsü) etkisizdir.
 * Bu sarmalayıcı: `runWithRequestCache` içinde çağrılırsa istek boyunca aynı argümanlarla tek kez çalışır
 * (argümanlar React cache gibi kimlikle karşılaştırılır), dışında React `cache()` ile aynıdır.
 * Böylece eski panelde bir çizim içinde paylaşılan getCurrentUser, getEnabledModules… köprüde de paylaşılır.
 */
type Node = { has: boolean; value: unknown; next: Map<unknown, Node> | null };

const store = new AsyncLocalStorage<WeakMap<object, Node>>();

/** fn'i istek önbelleği açıkken çalıştırır (yalnız okuma: veri köprüsü). */
export function runWithRequestCache<T>(fn: () => Promise<T>): Promise<T> {
  return store.run(new WeakMap(), fn);
}

export function cache<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const viaReact = reactCache(fn);
  return (...args: A): R => {
    const roots = store.getStore();
    if (!roots) return viaReact(...args);
    let node = roots.get(fn);
    if (!node) {
      node = { has: false, value: undefined, next: null };
      roots.set(fn, node);
    }
    for (const arg of args) {
      node.next ??= new Map();
      let child = node.next.get(arg);
      if (!child) {
        child = { has: false, value: undefined, next: null };
        node.next.set(arg, child);
      }
      node = child;
    }
    if (!node.has) {
      node.value = fn(...args);
      node.has = true;
    }
    return node.value as R;
  };
}
