# Taşıma rehberi (eski panel → Expo)

Hedef: Her ekran Expo'da **aynı adreste**, **aynı veri ve davranışla**, **aynı erişilebilir adlarla** çalışır. Kanıt: o ekranın eşdeğerlik testleri iki hedefte de yeşil. Mimari: [MIMARI.md](MIMARI.md).

## Bir ekranı taşımak: 4 adım

### 1. Loader çıkar (web tarafı, davranış değişmez)
- Sayfanın (`src/app/(app)/.../page.tsx`) veri çeken ve erişim denetleyen kısmını **olduğu gibi** `src/lib/loaders/<modul>.ts` içine bir fonksiyona taşı: `requireX()`, `redirect()`, `notFound()`, sorgular, hesaplanan değerler. JSX'te kullanılan her şeyi JSON-serileştirilebilir bir nesne olarak döndür (Date yerine string, Set yerine dizi; fonksiyon yok).
- Fonksiyonu modül dosyasındaki `LOADERS` nesnesine kaydet. Anahtar = adres, dinamik parçalar `:` ile: `"merkez/kullanicilar/:id/yetkiler"`. Loader `({ params, searchParams })` alır; `params` dinamik parçalar sırayla, `searchParams` `URLSearchParams`.
- Sayfa bu fonksiyonu çağırır: `const data = await loadX({ params: [id], searchParams: toSearchParams(await searchParams) })` ve JSX'i değiştirmeden `data`'dan besler. **Sayfanın görünümü ve davranışı birebir aynı kalmalı.**
- Layout'lardaki erişim denetimi/veri (ör. `projeler/[id]/layout.tsx`) da aynı şekilde ayrı bir loader olur.
- Client bileşenlerin kendi `fetch` ettiği uç noktalar zaten `/api/*`; dokunma.

### 2. Expo ekranı
- Dosya: `uygulama/src/app/(app)/<aynı yol>.tsx` (dinamik: `[id].tsx` / `[id]/index.tsx`). Personel portalı: `uygulama/src/app/(portal)/...`.
- Veri: `const { data, loading, notFound, reload } = useVeri<T>("merkez/kullanicilar/" + id, aramaParametreleri)` (`~/lib/use-veri`). Yükleme sırasında `~/components` iskeletlerini göster; `notFound` → `~/components/not-found` (eski 404 sayfasıyla aynı metin).
- Arama parametreleri: `useLocalSearchParams()`; filtre/sayfa değişimi `router.setParams` ya da `Link`.
- Tip: loader'ın dönüş tipi `Awaited<ReturnType<typeof loadX>>`; Expo'dan `import type` ile alınabilir (yalnız tip, kod değil).

### 3. Eylemler
- Formlar ve düğmeler aynı server action'ı çağırır: `eylem<ActionState>("users.createStaffUser", values)` (`~/lib/api`). FormData bekleyen action'lar için `eylem("dosya.fn", form({ alan: değer }))`.
- Dönüş (`ActionState`: `error`, `message`, `fieldErrors`) eski formdaki gibi gösterilir. Action `redirect()` ederse `eylem` `Yonlendirme` fırlatır → `git(e.yol)`.
- Eski panelde `revalidatePath` ile yenilenen veriler için başarıdan sonra `reload()`.
- Doğrulama: aynı zod şeması (`@/lib/schemas*`), `react-hook-form` + `zodResolver`, eski formdaki `mode` ile.
- Dosya yükleme: aynı akış (prepare action → imzalı adrese PUT → register action).

### 4. Görünüm ve erişilebilirlik
- Tailwind sınıfları **aynen** (`className`, NativeWind). Renkler/tema aynı (`uygulama/src/global.css`).
- Öğe eşlemesi:

| Web | Expo |
|---|---|
| `div`, `section`, `aside` | `View` (bölge adı varsa `role="region"` + `aria-label`) |
| `span`, `p`, `strong`, `label` | `Text` (metin her zaman `Text` içinde) |
| `h1`…`h3` | `Text role="heading" aria-level={n}` |
| `a`, `next/link` | `Link` (`expo-router`); panel dışı adres (`/api/...`, `/`) için `~/components/dis-link` |
| `button` | `Pressable role="button"`, görünen metinle aynı ad; yalnız simgeli düğmede `aria-label` (eski paneldeki ile aynı) |
| `input`, `textarea` | `TextInput` + `aria-label` = alan etiketi (eski paneldeki erişilebilir ad) |
| `select` | `~/components/select` (role="combobox", seçenekler eski paneldeki metinlerle) |
| `table/tr/th/td` | `View role="table"/"row"/"columnheader"/"cell"` (`~/components/table`) |
| `dialog` | `~/components/dialog` (`role="dialog"`, `aria-label`) |
| uyarı kutusu | `role="alert"` |
| `nav aria-label="…"` | `View role="navigation" aria-label="…"` |
| lucide-react | lucide-react-native (aynı adlar) |

- **Erişilebilir adlar eski panelle birebir aynı olmalı**: testler bunlarla eleman buluyor (`getByRole(..., { name })`, `getByLabel`, `getByText`). Eski panelde bir eksik varsa (`tests/*/kapsam-disi.json` → ERISILEBILIRLIK) Expo'da doğrusunu yap.
- Web'e özgü API yok (`window`, `document`, DOM olayları) — gerekiyorsa `Platform.OS === "web"` koruması.
- Tarih/sayı: `@/lib/format` (aynı fonksiyonlar), saat dilimi `Europe/Istanbul`.

## Doğrulama (her ekran)

```bash
cd uygulama && npx tsc --noEmit                      # Expo tipleri
cd .. && npx tsc --noEmit -p .                        # web tipleri (loader değişikliği)
cd tests-e2e
node scripts/kos.mjs eski tests/<alan>/<dosya>.spec.ts   # loader sonrası eski panel hâlâ aynı mı
node scripts/kos.mjs yeni tests/<alan>/<dosya>.spec.ts   # Expo aynı mı
```

`kos.mjs` bir kuyruktur: başka tur sürüyorsa bekler. Bir test **eski** panelde de kırmızıysa (temel çizgide kırmızı) bu, test hatasıdır; `docs/expo-gecis/temel-cizgi.md`'deki listeye bakın, yeni panelde o testi şimdilik dikkate almayın.

## Yapılmayacaklar
- Eski panelin davranışını değiştirmek (görünüm, metin, yönlendirme, yetki). Loader çıkarma saf taşımadır.
- Testleri değiştirmek (yalnızca eski panelde de kırmızı olan, yanlış yazılmış testler; gerekçesiyle).
- `supabase/migrations`, `.env*`, `tests-e2e/lib/*` dosyalarına dokunmak.
- Canlı veritabanına bağlanmak (yerel `.env.development.local` canlıyı gösterir; testler yalnız `.env.test.local`).
