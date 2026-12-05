import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui";
import { FormTemplateUpload } from "@/components/forms/form-template-upload";
import { loadFormEkle } from "@/lib/loaders/operasyon-belgeler";

export const metadata: Metadata = { title: "Form ekle" };

export default async function FormAddPage() {
  await loadFormEkle();
  return (
    <>
      <Card>
        <CardHeader title="Form ekle" description="Form şablonunu (PDF, Word, Excel) seçin; başlık ve açıklama yazıp kaydedin." />
        <FormTemplateUpload />
      </Card>
    </>
  );
}
