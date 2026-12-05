/** Cari Hesap → Tahsilat girişi: firmadan yapılan tahsilat kaydı. Eski panel cari-hesap/tahsilat-ekle/page.tsx. */
import { CariGirisEkrani } from "~/components/finans/cari-giris-formu";
import { useBaslik } from "~/components/merkez/ortak";

export default function TahsilatGirisi() {
  useBaslik("Tahsilat girişi");
  return <CariGirisEkrani kind="tahsilat" />;
}
