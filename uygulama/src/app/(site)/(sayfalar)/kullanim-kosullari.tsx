/**
 * Kullanım Koşulları (eski src/app/(site)/(sayfalar)/kullanim-kosullari/page.tsx; metin aynı).
 * TASLAK — avukat incelemesinden geçmedi. Sorumluluk ve yetki hükümleri avukatla netleştirilmeli.
 */
import { BRAND } from "@/lib/brand";
import { COMPANY, JURISDICTION, LEGAL_UPDATED_AT, mailHref } from "@/lib/site";
import { CompanyRef } from "~/components/site/legal-bits";
import { LegalPage } from "~/components/site/page-hero";
import { Fact } from "~/components/site/parts";
import { A, H2, Li, P, Ul } from "~/components/site/prose";
import { sayfaMeta } from "~/lib/site-meta";

export function generateMetadata() {
  return sayfaMeta({
    title: "Kullanım Koşulları",
    description: `${BRAND} web sitesi ve portalının kullanım koşulları: hesaplar, kullanım kuralları, fikri mülkiyet, sorumluluk ve uygulanacak hukuk.`,
    path: "/kullanim-kosullari",
  });
}

export default function TermsPage() {
  return (
    <LegalPage
      title="Kullanım Koşulları"
      path="/kullanim-kosullari"
      updated={LEGAL_UPDATED_AT}
      lead={`${BRAND} web sitesini ve portalını kullanırken geçerli olan kuralları açıklar. Siteyi veya portalı kullanarak bu koşulları kabul etmiş olursunuz.`}
    >
      <H2 id="taraflar">1. Taraflar ve kapsam</H2>
      <P>
        {BRAND} web sitesi ve portalı (“Platform”) <CompanyRef /> tarafından işletilir. Bu koşullar; web sitesini ziyaret eden,
        iletişim formunu kullanan, portala giriş yapan ve QR devriye sayfalarını kullanan herkes (“Kullanıcı”) için geçerlidir.
        Şirket ile hizmet sözleşmesi bulunan müşteriler (“Müşteri”) bakımından, bu koşullarla hizmet sözleşmesi arasında
        farklılık olması hâlinde hizmet sözleşmesi hükümleri uygulanır.
      </P>

      <H2 id="hesaplar">2. Hesaplar</H2>
      <Ul>
        <Li>Portala kendi kendine kayıt olunamaz; hesaplar Şirket tarafından açılır ve kullanıcı adı ile parola Kullanıcı’ya iletilir.</Li>
        <Li>Hesaplar kişiseldir. Kullanıcı adınızı ve parolanızı başkasıyla paylaşmamak ve güvenli tutmak sizin sorumluluğunuzdadır.</Li>
        <Li>Hesabınızın yetkisiz kullanıldığından şüphelenirseniz derhâl Şirket’e bildirmeniz gerekir; parolanız Şirket tarafından sıfırlanır.</Li>
        <Li>
          Her hesap yalnızca kendisine tanımlanan rol ve yetkiler ölçüsünde, ilgili firma ve projelerin bilgilerini görebilir.
          Müşteri hesaplarına verilen yetkiler Müşteri’nin talebi doğrultusunda belirlenir.
        </Li>
        <Li>
          Şirket; bu koşullara veya hizmet sözleşmesine aykırılık, güvenlik riski, Müşteri’nin talebi ya da sözleşmenin sona ermesi
          hâllerinde hesapları kısıtlayabilir veya kapatabilir.
        </Li>
      </Ul>

      <H2 id="kurallar">3. Kullanım kuralları</H2>
      <P>Platformu kullanırken şunları yapmamayı kabul edersiniz:</P>
      <Ul>
        <Li>Yetkiniz olmayan hesaplara, verilere veya sistemlere erişmeye çalışmak, güvenlik önlemlerini aşmaya veya test etmeye çalışmak,</Li>
        <Li>Platformu aşırı yükleyecek otomatik istekler göndermek, yazılımı kopyalamak, tersine mühendislik uygulamak,</Li>
        <Li>Zararlı yazılım içeren, hukuka aykırı veya üçüncü kişilerin haklarını ihlal eden içerik yüklemek,</Li>
        <Li>Portalda gördüğünüz bilgileri yetkisiz kişilerle paylaşmak veya hizmet amacı dışında kullanmak,</Li>
        <Li>İletişim formunu toplu, otomatik veya yanıltıcı mesajlar göndermek için kullanmak.</Li>
      </Ul>

      <H2 id="veriler">4. Yüklenen bilgi ve belgeler</H2>
      <P>
        Portala yüklenen personel bilgileri ve belgeler, hizmet sözleşmesi kapsamında Müşteri adına işlenir. Platforma kişisel
        veri giren veya yükleyen taraf, bu verilerin hukuka uygun olarak elde edildiğinden ve gerekli aydınlatmanın yapıldığından
        sorumludur. Kişisel verilerin işlenmesine ilişkin ayrıntılar{" "}
        <A href="/kvkk-aydinlatma-metni">KVKK Aydınlatma Metni</A> ve <A href="/gizlilik-politikasi">Gizlilik Politikası</A>’ndadır.
      </P>

      <H2 id="devriye">5. QR devriye sayfaları</H2>
      <P>
        Devriye noktalarındaki QR etiketleri giriş gerektirmeyen sayfaları açar ve yalnızca görevlendirilmiş devriye personeli
        tarafından kullanılmalıdır. Proje PIN’i gizlidir; yetkisiz kişilerle paylaşılmamalıdır. Devriye kayıtlarının doğruluğu
        okutmayı yapan görevlinin sorumluluğundadır.
      </P>

      <H2 id="asistan">6. Yardım asistanı (Opsuyon AI)</H2>
      <P>
        Portaldaki yardım asistanı, portalın kullanımı hakkında yapay zekâ ile üretilmiş bilgilendirici yanıtlar verir. Yanıtlar
        hatalı veya eksik olabilir; hukuki, mali veya iş sağlığı ve güvenliği tavsiyesi değildir. Asistana kişisel veya gizli
        bilgi yazmayınız; sorularınız yanıt üretilmesi için yapay zekâ hizmet sağlayıcısına iletilir.
      </P>

      <H2 id="fikri-mulkiyet">7. Fikri mülkiyet</H2>
      <P>
        {BRAND} adı ve logosu, Platform’un yazılımı, tasarımı ve içerikleri Şirket’e veya lisans verenlerine aittir. Bunlar
        Şirket’in yazılı izni olmadan kopyalanamaz, çoğaltılamaz, dağıtılamaz veya başka bir hizmette kullanılamaz. Müşteri’nin
        yüklediği bilgi ve belgeler üzerindeki haklar Müşteri’de kalır.
      </P>

      <H2 id="sureklilik">8. Hizmetin sürekliliği ve değişiklikler</H2>
      <P>
        Şirket, Platform’un kesintisiz ve hatasız çalışması için makul özeni gösterir; ancak bakım, güncelleme, hizmet
        sağlayıcılardan kaynaklanan sorunlar veya mücbir sebepler nedeniyle kesintiler yaşanabilir. Platform’un özellikleri zaman
        içinde geliştirilebilir, değiştirilebilir veya kaldırılabilir. Müşteri’ye karşı taahhüt edilen hizmet düzeyi, hizmet
        sözleşmesinde belirlenir.
      </P>

      <H2 id="sorumluluk">9. Sorumluluk</H2>
      <P>
        Web sitesindeki tanıtım içerikleri genel bilgilendirme amaçlıdır ve teklif niteliği taşımaz. Şirket’in Müşteri’ye karşı
        sorumluluğu hizmet sözleşmesi hükümlerine tabidir. Kanunun emredici hükümleri ile kast ve ağır ihmal hâlleri saklı
        kalmak üzere Şirket; Kullanıcı’nın bu koşullara aykırı kullanımından, hesap bilgilerinin Kullanıcı tarafından üçüncü
        kişilerle paylaşılmasından ve üçüncü kişilere ait sitelerin içeriğinden sorumlu değildir.
      </P>

      <H2 id="baglantilar">10. Üçüncü taraf bağlantıları</H2>
      <P>
        Platform’da üçüncü kişilere ait sitelere bağlantılar bulunabilir. Bu sitelerin içeriği ve gizlilik uygulamaları
        üzerinde Şirket’in kontrolü yoktur.
      </P>

      <H2 id="degisiklik">11. Koşulların değiştirilmesi</H2>
      <P>
        Şirket bu koşulları gerektiğinde güncelleyebilir. Güncel metin her zaman bu sayfada yayımlanır ve sayfanın üstündeki
        “Son güncelleme” tarihi değişir.
      </P>

      <H2 id="hukuk">12. Uygulanacak hukuk ve yetkili yer</H2>
      <P>
        Bu koşullar Türkiye Cumhuriyeti hukukuna tabidir. Bu koşullardan doğan uyuşmazlıklarda <Fact value={JURISDICTION} />{" "}
        yetkilidir. Tüketici sıfatını taşıyan kişilerin kanundan doğan hakları saklıdır.
      </P>

      <H2 id="iletisim">13. İletişim</H2>
      <P>
        Bu koşullarla ilgili sorularınız için <Fact value={COMPANY.email} href={mailHref(COMPANY.email, "Kullanım koşulları")} />{" "}
        adresine yazabilir veya <A href="/iletisim">iletişim formunu</A> kullanabilirsiniz.
      </P>
    </LegalPage>
  );
}
