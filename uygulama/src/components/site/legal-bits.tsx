/**
 * Yasal metinlerin ortak parçaları (eski src/components/site/legal-bits.tsx): "Şirket" tanımı, veri sorumlusu kimlik
 * tablosu (satır başlıklı), başvuru kanalları listesi. Şirket bilgileri tek kaynaktan (@/lib/site).
 */
import type { ReactNode } from "react";
import { COMPANY, KVKK, has, mailHref } from "@/lib/site";
import { CompanyAddress, Fact } from "./parts";
import { Li, ProseTable, Ul } from "./prose";

/** Yasal metinlerde "Şirket" tanımı: unvan (yer tutucuysa işaretli). Metnin içinde kullanılır. */
export function CompanyRef() {
  return (
    <>
      <Fact value={COMPANY.legalName} /> (“Şirket”)
    </>
  );
}

/** Veri sorumlusu kimlik bilgileri (Aydınlatma Tebliği m.5: unvan, adres; doldurulmuşsa MERSİS, KEP). */
export function ControllerIdentity() {
  const sameMail = KVKK.email === COMPANY.email;
  const rows: [string, ReactNode][] = [
    ["Unvan", <Fact key="u" value={COMPANY.legalName} />],
    ["Adres", <CompanyAddress key="a" />],
  ];
  if (has(COMPANY.mersis)) rows.push(["MERSİS no", <Fact key="m" value={COMPANY.mersis} />]);
  if (has(COMPANY.kep)) rows.push(["KEP adresi", <Fact key="k" value={COMPANY.kep} />]);
  rows.push([sameMail ? "E-posta (KVKK başvuruları dahil)" : "KVKK başvuru e-postası", <Fact key="e" value={KVKK.email} href={mailHref(KVKK.email)} />]);
  if (!sameMail) rows.push(["Genel e-posta", <Fact key="g" value={COMPANY.email} href={mailHref()} />]);
  if (has(KVKK.verbis)) rows.push(["VERBİS kayıt no", <Fact key="v" value={KVKK.verbis} />]);
  return <ProseTable rowHeader rows={rows} />;
}

/** Başvuru kanalları: Veri Sorumlusuna Başvuru Usul ve Esasları Hakkında Tebliğ m.5. */
export function ApplicationChannels() {
  return (
    <Ul>
      <Li>
        Islak imzalı dilekçeyle, şahsen ya da posta / noter aracılığıyla şu adrese: <CompanyAddress />.
      </Li>
      {has(COMPANY.kep) && (
        <Li>
          Güvenli elektronik imza veya mobil imza ile imzalanmış olarak kayıtlı elektronik posta (KEP) adresimize: <Fact value={COMPANY.kep} />.
        </Li>
      )}
      <Li>
        Daha önce bize bildirdiğiniz ve sistemimizde kayıtlı olan e-posta adresinizden şu adrese:{" "}
        <Fact value={KVKK.email} href={mailHref(KVKK.email, "KVKK başvurusu")} />.
      </Li>
    </Ul>
  );
}
