/** Cari Hesap → Fatura girişi: firmaya fatura (genel toplam) kaydı. Eski panel cari-hesap/fatura-ekle/page.tsx. */
import { CariGirisEkrani } from "~/components/finans/cari-giris-formu";
import { useBaslik } from "~/components/merkez/ortak";

export default function FaturaGirisi() {
  useBaslik("Fatura girişi");
  return <CariGirisEkrani kind="fatura" />;
}
