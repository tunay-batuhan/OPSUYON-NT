/** Form ekle (eski panel src/app/(app)/formlar/ekle/page.tsx): yalnız belge yöneticisi merkez, diğerleri 404. Veri: "formlar/ekle". */
import { Card, CardHeader } from "~/components/ui";
import { FormTemplateUpload } from "~/components/operasyon/belgeler/form-sablonu";
import { Ekran, useBaslik } from "~/components/operasyon/ortak";
import { useVeri } from "~/lib/use-veri";

export default function FormEkleSayfasi() {
  useBaslik("Form ekle");
  const v = useVeri<{ manage: boolean }>("formlar/ekle");
  return (
    <Ekran v={v}>
      {() => (
        <Card>
          <CardHeader title="Form ekle" description="Form şablonunu (PDF, Word, Excel) seçin; başlık ve açıklama yazıp kaydedin." />
          <FormTemplateUpload />
        </Card>
      )}
    </Ekran>
  );
}
