/**
 * KVKK Aydınlatma Metni (eski src/app/(site)/(sayfalar)/kvkk-aydinlatma-metni/page.tsx; metin aynı).
 * TASLAK — avukat incelemesinden geçmedi. Ürünün bugünkü işleyişine göre yazıldı (12 Kasım 2026).
 * Şirket bilgileri src/lib/site.ts'den gelir. Avukatla netleştirilecek noktalar docs/yol-haritasi.md §14'te.
 */
import { BRAND } from "@/lib/brand";
import { LEGAL_UPDATED_AT } from "@/lib/site";
import { ApplicationChannels, CompanyRef, ControllerIdentity } from "~/components/site/legal-bits";
import { LegalPage } from "~/components/site/page-hero";
import { A, H2, Harfli, Li, P, ProseTable, Strong, Ul } from "~/components/site/prose";
import { sayfaMeta } from "~/lib/site-meta";

export function generateMetadata() {
  return sayfaMeta({
    title: "KVKK Aydınlatma Metni",
    description: `6698 sayılı KVKK kapsamında ${BRAND} web sitesi, iletişim formu, portal ve QR devriye sistemi aracılığıyla işlenen kişisel veriler hakkında aydınlatma metni.`,
    path: "/kvkk-aydinlatma-metni",
  });
}

export default function KvkkPage() {
  return (
    <LegalPage
      title="KVKK Aydınlatma Metni"
      path="/kvkk-aydinlatma-metni"
      updated={LEGAL_UPDATED_AT}
      lead="6698 sayılı Kişisel Verilerin Korunması Kanunu’nun 10. maddesi ve Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak Usul ve Esaslar Hakkında Tebliğ uyarınca, kişisel verilerinizin kim tarafından, hangi amaçla ve nasıl işlendiğini açıklar."
    >
      <H2 id="veri-sorumlusu">1. Veri sorumlusu</H2>
      <P>
        Kişisel verileriniz, veri sorumlusu sıfatıyla <CompanyRef /> tarafından, {BRAND} web sitesi ve portalı aracılığıyla
        aşağıda açıklanan kapsamda işlenmektedir.
      </P>
      <ControllerIdentity />

      <H2 id="kapsam">2. Bu metin kimleri kapsar?</H2>
      <Ul>
        <Li>Web sitemizi ziyaret edenler,</Li>
        <Li>İletişim formu aracılığıyla bize ulaşanlar,</Li>
        <Li>{BRAND} portalının kullanıcıları (müşteri firma çalışanları ve Şirket çalışanları),</Li>
        <Li>QR devriye sistemini kullanan saha görevlileri,</Li>
        <Li>Müşterilerimiz adına portalda bilgileri yönetilen personel (bu grup için ayrıca 8. bölüme bakınız).</Li>
      </Ul>

      <H2 id="veriler">3. İşlenen kişisel veriler, amaçlar ve hukuki sebepler</H2>
      <ProseTable
        head={["Kimden", "Hangi veriler", "Amaç", "Hukuki sebep (KVKK m.5/2)"]}
        rows={[
          ["İletişim formunu kullananlar", "Kimlik (ad soyad), iletişim (e-posta, isteğe bağlı telefon), firma adı (isteğe bağlı), talep konusu ve mesaj içeriği; işlem güvenliği (gönderim zamanı, IP adresinin gizli anahtarla alınmış ve geri çevrilemeyen özeti).", "Talebinizi değerlendirmek ve yanıtlamak, teklif ve demo süreçlerini yürütmek, formun kötüye kullanılmasını (otomatik ve toplu gönderim) önlemek.", "(c) bir sözleşmenin kurulmasıyla doğrudan ilgili olması (teklif ve demo talepleri); (f) meşru menfaat (taleplere yanıt verme, güvenlik)."],
          ["Web sitesi ziyaretçileri", "İşlem güvenliği: IP adresi, tarih-saat, istenen sayfa ve tarayıcı bilgisi (barındırma hizmeti sağlayıcısının sunucu kayıtlarında).", "Sitenin güvenli ve kesintisiz çalışması, hataların ve kötüye kullanımın tespiti.", "(f) meşru menfaat."],
          ["Portal kullanıcıları", "Kimlik (ad soyad), iletişim (telefon), kullanıcı adı, bağlı olunan firma, rol ve yetkiler; işlem güvenliği (oturum bilgisi, son giriş zamanı, portalda yapılan değişikliklerin kaydı); portal içi mesajlar; yardım asistanını (Opsuyon AI) kullanırsanız yazdığınız sorular.", "Hesabın açılması ve yönetimi, hizmet sözleşmesinin yürütülmesi, yetkilendirme, işlem güvenliğinin sağlanması, destek verilmesi.", "(c) sözleşmenin ifası; (ç) hukuki yükümlülük; (f) meşru menfaat (işlem güvenliği ve kayıt)."],
          ["QR devriye görevlileri", "Ad soyad, okutulan nokta ve saati, tur başlangıç / bitiş zamanı, izin verirseniz konum bilgisi, telefonu tura bağlayan rastgele anahtar (veritabanında yalnızca özeti tutulur).", "Devriye hizmetinin yürütülmesi, raporlanması ve hizmetin yerine getirildiğinin gösterilmesi.", "(c) sözleşmenin ifası; (f) meşru menfaat."],
        ]}
      />
      <P>
        Konum bilgisi yalnızca tarayıcınızın konum izni verildiğinde ve okutma anında alınır; izin vermezseniz okutma konumsuz
        kaydedilir. Web sitemizde reklam, analiz ya da kullanıcı izleme amaçlı çerez veya araç kullanılmaz (bkz.{" "}
        <A href="/cerez-politikasi">Çerez Politikası</A>).
      </P>

      <H2 id="toplama">4. Kişisel verilerin toplanma yöntemi</H2>
      <P>
        Kişisel verileriniz; web sitesindeki iletişim formu, portal ekranları ve QR devriye sayfası aracılığıyla sizin
        tarafınızdan, portalı kullanan müşterilerimiz ve Şirket çalışanları tarafından girilerek, tarayıcınızın gönderdiği
        teknik bilgiler ve zorunlu çerezler ile barındırma hizmeti sağlayıcısının otomatik sunucu kayıtları yoluyla, elektronik
        ortamda otomatik ve kısmen otomatik yöntemlerle toplanır.
      </P>

      <H2 id="aktarim">5. Kişisel verilerin aktarılması</H2>
      <P>Kişisel verileriniz, yukarıdaki amaçlarla sınırlı olmak üzere şu alıcı gruplarına aktarılabilir:</P>
      <Ul>
        <Li>
          <Strong>Hizmet sağlayıcılarımız (veri işleyenler):</Strong> sunucu barındırma, veritabanı, kimlik doğrulama ve
          dosya depolama hizmeti sağlayıcıları ile yalnızca yardım asistanını kullandığınızda, yazdığınız sorular ile adınız ve
          rolünüzle sınırlı olmak üzere yapay zekâ hizmet sağlayıcısı.
        </Li>
        <Li>
          <Strong>Müşterilerimiz:</Strong> portal kullanıcısı ve personel bilgileri, yalnızca ilgili müşteri firmanın yetkili
          hesaplarına ve yetkileri ölçüsünde.
        </Li>
        <Li>
          <Strong>Yetkili kamu kurum ve kuruluşları ile yargı mercileri:</Strong> hukuki yükümlülüklerimiz kapsamında ve talep
          edilmesi hâlinde.
        </Li>
        <Li>
          <Strong>Hukuk ve mali müşavirlik danışmanlarımız:</Strong> bir hakkın tesisi, kullanılması veya korunması için gerekli
          olduğunda.
        </Li>
      </Ul>
      <P>
        Web sitesi ve portal Türkiye’deki sunucularımızda çalışır. Bazı hizmet sağlayıcılarımızın sunucuları yurt dışında
        bulunduğundan, bu sağlayıcılara yapılan aktarımlar yurt dışına aktarım niteliğindedir ve KVKK’nın 9. maddesinde öngörülen uygun güvencelerden biri (örneğin Kişisel Verileri Koruma
        Kurulu tarafından ilan edilen standart sözleşmenin imzalanması ve Kurul’a bildirilmesi) sağlanarak gerçekleştirilir.
      </P>

      <H2 id="saklama">6. Saklama süreleri</H2>
      <P>
        Kişisel verileriniz işlenme amacının gerektirdiği süre ve ilgili mevzuattaki saklama süreleri boyunca saklanır, süre
        sonunda silinir, yok edilir veya anonim hâle getirilir. Başlıca süreler:
      </P>
      <Ul>
        <Li>İletişim formu mesajları: gönderimden itibaren 12 ay (sonra otomatik silinir).</Li>
        <Li>İletişim formunda IP adresi özeti: 30 gün (yalnızca gönderim sınırı için).</Li>
        <Li>Portaldaki işlem geçmişi (kim, neyi, ne zaman değiştirdi): 1 ay.</Li>
        <Li>QR devriye okutmaları ve turları: 1 ay.</Li>
        <Li>
          Portal hesap bilgileri ve müşterilerimiz adına tutulan kayıtlar: hizmet sözleşmesi süresince; sözleşme sona erdiğinde
          müşterinin talimatı ve yasal saklama süreleri doğrultusunda silinir veya iade edilir.
        </Li>
      </Ul>
      <P>
        Ayrıntılar için <A href="/gizlilik-politikasi">Gizlilik Politikası</A>’na bakabilirsiniz.
      </P>

      <H2 id="haklar">7. KVKK’nın 11. maddesi kapsamındaki haklarınız</H2>
      <P>Şirket’e başvurarak;</P>
      <Harfli
        items={[
          ["a)", "kişisel verilerinizin işlenip işlenmediğini öğrenme,"],
          ["b)", "kişisel verileriniz işlenmişse buna ilişkin bilgi talep etme,"],
          ["c)", "kişisel verilerinizin işlenme amacını ve bunların amacına uygun kullanılıp kullanılmadığını öğrenme,"],
          ["ç)", "yurt içinde veya yurt dışında kişisel verilerinizin aktarıldığı üçüncü kişileri bilme,"],
          ["d)", "kişisel verilerinizin eksik veya yanlış işlenmiş olması hâlinde bunların düzeltilmesini isteme,"],
          ["e)", "KVKK’nın 7. maddesinde öngörülen şartlar çerçevesinde kişisel verilerinizin silinmesini veya yok edilmesini isteme,"],
          ["f)", "düzeltme, silme ve yok etme işlemlerinin, kişisel verilerin aktarıldığı üçüncü kişilere bildirilmesini isteme,"],
          ["g)", "işlenen verilerin münhasıran otomatik sistemler vasıtasıyla analiz edilmesi suretiyle aleyhinize bir sonucun ortaya çıkmasına itiraz etme,"],
          ["ğ)", "kişisel verilerinizin kanuna aykırı olarak işlenmesi sebebiyle zarara uğramanız hâlinde zararın giderilmesini talep etme"],
        ]}
      />
      <P>haklarına sahipsiniz.</P>

      <H2 id="personel">8. Müşterilerimiz adına işlenen personel verileri</H2>
      <P>
        Portalda, müşterilerimizin (işveren firmaların) çalışanlarına ait özlük evrakı, puantaj, izin, bordro, eğitim, denetim,
        savunma ve ihtar, kıyafet ve ekipman gibi bilgiler, müşterilerimizle yaptığımız hizmet sözleşmesi kapsamında ve onların
        talimatıyla işlenir. Bu verilerin veri sorumlusu kural olarak ilgili işveren firmadır; Şirket bu verileri veri işleyen
        sıfatıyla işler. Bu kapsamdaki çalışanlar haklarını öncelikle işverenlerine iletebilir; Şirket’e ulaşan başvurular
        gecikmeksizin ilgili işverene iletilir ve başvurunun yanıtlanmasına destek olunur.
      </P>
      <P>
        Personelin TC kimlik numarası, IBAN, adres, telefon ve doğum tarihi gibi kişisel bilgileri müşteri hesaplarına açılmaz;
        Şirket içinde de yalnızca bu bilgileri görme yetkisi verilen hesaplar tarafından görülebilir.
      </P>

      <H2 id="basvuru">9. Başvuru yöntemi</H2>
      <P>
        Haklarınıza ilişkin taleplerinizi, Veri Sorumlusuna Başvuru Usul ve Esasları Hakkında Tebliğ’e uygun olarak aşağıdaki
        yollardan biriyle iletebilirsiniz:
      </P>
      <ApplicationChannels />
      <P>
        Başvurunuzda adınız soyadınız, yazılı başvuruda imzanız, Türkiye Cumhuriyeti vatandaşları için TC kimlik numaranız
        (yabancılar için uyruğunuz ve pasaport ya da kimlik numaranız), tebligata esas yerleşim yeri veya iş yeri adresiniz,
        varsa bildirime esas e-posta adresiniz ve telefon numaranız ile talebinizin konusu bulunmalıdır.
      </P>
      <P>
        Başvurunuz, talebin niteliğine göre en geç otuz gün içinde ücretsiz olarak sonuçlandırılır. İşlemin ayrıca bir maliyet
        gerektirmesi hâlinde Kişisel Verileri Koruma Kurulu’nca belirlenen tarifedeki ücret alınabilir. Başvurunuzun
        reddedilmesi, verilen cevabı yetersiz bulmanız veya süresinde cevap verilmemesi hâlinde; cevabı öğrendiğiniz tarihten
        itibaren otuz gün ve her hâlde başvuru tarihinden itibaren altmış gün içinde Kurul’a şikâyette bulunabilirsiniz.
      </P>
    </LegalPage>
  );
}
