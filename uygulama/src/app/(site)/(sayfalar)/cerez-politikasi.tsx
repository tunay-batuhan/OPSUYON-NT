/**
 * Çerez Politikası (eski src/app/(site)/(sayfalar)/cerez-politikasi/page.tsx; metin aynı).
 * TASLAK — avukat incelemesinden geçmedi. Liste koddaki gerçek kullanıma göre çıkarıldı (12 Kasım 2026):
 * Supabase oturum çerezi, opsuyon_devriye (src/app/actions/patrol-tour.ts), localStorage opsuyon:devriye:anahtar ve
 * opsuyon:devriye:son (devriye tarama ekranı). Yeni bir çerez / depolama anahtarı eklenirse bu tablo güncellenmeli.
 */
import { BRAND } from "@/lib/brand";
import { LEGAL_UPDATED_AT } from "@/lib/site";
import { CompanyRef } from "~/components/site/legal-bits";
import { LegalPage } from "~/components/site/page-hero";
import { A, Code, H2, Li, P, ProseTable, Ul } from "~/components/site/prose";
import { sayfaMeta } from "~/lib/site-meta";

export function generateMetadata() {
  return sayfaMeta({
    title: "Çerez Politikası",
    description: `${BRAND} web sitesi ve portalında kullanılan çerezler ve yerel depolama: yalnızca oturum ve devriye için zorunlu olanlar; reklam ve analiz çerezi yok.`,
    path: "/cerez-politikasi",
  });
}

const HEAD = ["Ad", "Amaç", "Tür", "Süre"];

export default function CookiePage() {
  return (
    <LegalPage
      title="Çerez Politikası"
      path="/cerez-politikasi"
      updated={LEGAL_UPDATED_AT}
      lead="Hangi çerezleri ve tarayıcı depolama alanlarını neden kullandığımızı açıklar. Kısaca: yalnızca hizmetin çalışması için zorunlu olanları kullanıyoruz; reklam, analiz veya izleme çerezi kullanmıyoruz."
    >
      <H2 id="cerez-nedir">1. Çerez nedir?</H2>
      <P>
        Çerezler, ziyaret ettiğiniz web sitesinin tarayıcınıza kaydettiği küçük metin dosyalarıdır. Benzer amaçla tarayıcının
        “yerel depolama” (localStorage) alanı da kullanılabilir. Bu politika her ikisini de kapsar ve <CompanyRef /> tarafından
        işletilen {BRAND} web sitesi ile portalı için geçerlidir.
      </P>

      <H2 id="ozet">2. Kısaca</H2>
      <Ul>
        <Li>Tanıtım sayfalarımızı yalnızca gezen ziyaretçilerin tarayıcısına çerez bırakılmaz.</Li>
        <Li>Çerezler yalnızca portala giriş yaptığınızda ve QR devriye sayfasında tur başlattığınızda kullanılır.</Li>
        <Li>Reklam, analiz, sosyal medya veya üçüncü taraf izleme çerezi kullanılmaz; bu nedenle çerez onay penceresi gösterilmez.</Li>
      </Ul>

      <H2 id="liste">3. Kullandığımız çerezler</H2>
      <ProseTable
        head={HEAD}
        rows={[
          [
            <>
              <Code>sb-…-auth-token</Code>
              {"\n"}(gerekirse <Code>.0</Code>, <Code>.1</Code> parçaları)
            </>,
            "Portala giriş yapan kullanıcının oturumunu sürdürmek; sayfalar arasında yeniden giriş istenmemesi. Yalnızca giriş yapıldığında oluşur.",
            "Birinci taraf, zorunlu",
            "Çıkış yapınca silinir; çıkış yapılmazsa en fazla 400 gün.",
          ],
          [
            <Code key="c">opsuyon_devriye</Code>,
            "QR devriye sayfasında turu başlatan telefonu o tura bağlamak; sonraki noktalarda PIN sorulmaması. Yalnızca devriye sayfalarında oluşur.",
            "Birinci taraf, zorunlu",
            "12 saat",
          ],
        ]}
      />

      <H2 id="yerel-depolama">4. Yerel depolama (localStorage)</H2>
      <ProseTable
        head={["Anahtar", "Amaç", "Tür", "Süre"]}
        rows={[
          [
            <Code key="c">opsuyon:devriye:anahtar</Code>,
            "Devriye tur anahtarının yedeği: bazı telefonların QR uygulaması çerezi taşımadığı için tur bu anahtarla bulunur.",
            "Zorunlu",
            "12 saat sonra geçersiz sayılır; tur bitince silinir.",
          ],
          [
            <Code key="c">opsuyon:devriye:son</Code>,
            "Devriye sayfasında aynı telefondan en son seçilen görevliyi bir sonraki sefer önceden seçmek (yalnızca sistemdeki kayıt numarası tutulur, ad tutulmaz).",
            "İşlevsel",
            "Tarayıcı verileri silinene kadar.",
          ],
        ]}
      />

      <H2 id="hukuki">5. Hukuki dayanak</H2>
      <P>
        Zorunlu çerezler, talep ettiğiniz hizmetin (portala giriş, devriye kaydı) sunulabilmesi için gereklidir ve KVKK’nın 5/2-c
        (sözleşmenin ifası) ve 5/2-f (meşru menfaat) bentlerine dayanır. Kişisel Verileri Koruma Kurumu’nun Çerez Uygulamaları
        Hakkında Rehberi’ne göre bu tür çerezler için açık rıza alınması gerekmez. İleride analiz veya pazarlama amaçlı bir
        çerez kullanılması gündeme gelirse, bu çerezler ancak açık rızanız alındıktan sonra etkinleştirilir ve bu politika
        güncellenir.
      </P>

      <H2 id="yonetim">6. Çerezleri nasıl yönetebilirsiniz?</H2>
      <P>
        Tarayıcınızın ayarlarından çerezleri ve site verilerini görüntüleyebilir, silebilir veya engelleyebilirsiniz. Zorunlu
        çerezleri engellerseniz portala giriş yapamaz, devriye sayfasında her noktada kimlik doğrulaması gerekebilir. Portaldan
        “Çıkış” yaptığınızda oturum çerezi silinir.
      </P>

      <H2 id="ilgili">7. İlgili metinler</H2>
      <P>
        Kişisel verilerinizin işlenmesi hakkında ayrıntılı bilgi için <A href="/kvkk-aydinlatma-metni">KVKK Aydınlatma Metni</A>’ni
        ve <A href="/gizlilik-politikasi">Gizlilik Politikası</A>’nı inceleyebilirsiniz.
      </P>
    </LegalPage>
  );
}
