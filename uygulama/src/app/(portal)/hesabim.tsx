/**
 * Personel › Hesabım (eski panel src/app/(portal)/hesabim/page.tsx): parola değiştirme (ilk girişte zorunlu),
 * hesap bilgisi, çıkış. Veri: "hesabim" loader'ı (loadHesabim; `ilk` arama parametresi aynen gider).
 */
import { useBaslik } from "~/lib/baslik";
import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { KeyRound, LogOut } from "lucide-react-native";
import type { HesabimData } from "@/lib/loaders/portal";
import type { ActionState } from "@/lib/action-types";
import { changePasswordSchema } from "@/lib/schemas";
import { Form, PasswordField, SubmitButton } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { useAramaParametreleri } from "~/components/projeler/ortak";
import { useKabukYenile } from "~/components/portal/kabuk-yenile";
import { cn } from "~/components/ui";
import { eylem } from "~/lib/api";
import { cikisYap } from "~/lib/cikis";
import { git } from "~/lib/gezinme";
import { useVeri } from "~/lib/use-veri";

const web = Platform.OS === "web";

export default function HesabimEkrani() {
  useBaslik("Hesabım");
  const sp = useAramaParametreleri();
  const { data, reload } = useVeri<HesabimData>("hesabim", sp);
  const kabukYenile = useKabukYenile();
  const [cikiyor, setCikiyor] = useState(false);
  // yenilenirken eski veri ekranda kalır (form ve "Parolanız güncellendi." mesajı kaybolmasın)
  if (!data) return null;
  const { me, first } = data;

  return (
    <>
      <Text role="heading" aria-level={1} className="text-2xl font-bold tracking-tight text-fg">
        {me.must_change_password ? "Parolanızı belirleyin" : "Hesabım"}
      </Text>
      {me.must_change_password ? (
        <Text className="mt-2 rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand-hover">
          Hoş geldiniz {me.full_name.split(" ")[0]}. Size verilen parola geçicidir; devam etmek için kendi parolanızı belirleyin.
        </Text>
      ) : (
        <View className={cn("mt-4 rounded-2xl border border-border bg-surface text-sm", web && "divide-y divide-border")}>
          <View className="flex flex-row justify-between gap-4 px-4 py-3">
            <Text className="text-sm text-muted">Ad soyad</Text>
            <Text className="shrink text-right text-sm font-medium text-fg">{me.full_name}</Text>
          </View>
          <View className={cn("flex flex-row justify-between gap-4 px-4 py-3", !web && "border-t border-border")}>
            <Text className="text-sm text-muted">Kullanıcı adı</Text>
            <Text className="shrink text-right font-mono text-sm font-medium text-fg">{me.username}</Text>
          </View>
        </View>
      )}

      <View className="mt-6 rounded-2xl border border-border bg-surface p-4">
        <View role="heading" aria-level={2} className="flex flex-row items-center gap-2">
          <Ikon icon={KeyRound} className="size-5 text-brand" />
          <Text className="font-semibold text-fg">{first ? "Yeni parola" : "Parolayı değiştir"}</Text>
        </View>
        {/* PersonnelPasswordForm: ilk girişte parola belirlenince Görevlerim'e geçer */}
        <Form
          schema={changePasswordSchema}
          defaultValues={{ password: "", confirm: "" }}
          action={(v) => eylem<ActionState>("auth.changeOwnPassword", v)}
          onSuccess={() => {
            // eski panel: oturum çerezi yenilenir → düzen (kabuk: kilit, sekmeler) de sunucudan yeniden gelir
            void kabukYenile();
            if (me.must_change_password) git("/gorevlerim");
            else void reload();
          }}
          className="mt-4 gap-4"
        >
          <PasswordField name="password" label="Yeni parola" autoComplete="new-password" required hint="En az 8 karakter" large />
          <PasswordField name="confirm" label="Yeni parola (tekrar)" autoComplete="new-password" required large />
          <SubmitButton size="lg" className="w-full rounded-xl">{me.must_change_password ? "Parolamı kaydet ve devam et" : "Parolayı değiştir"}</SubmitButton>
        </Form>
      </View>

      <View className="mt-6">
        <Pressable
          role="button"
          disabled={cikiyor}
          onPress={async () => {
            setCikiyor(true);
            try {
              await cikisYap();
            } finally {
              setCikiyor(false);
            }
          }}
          className="flex w-full flex-row items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-3.5 text-base font-medium text-danger"
        >
          <Ikon icon={LogOut} className="size-5 text-danger" />
          <Text className="text-base font-medium text-danger">Çıkış yap</Text>
        </Pressable>
      </View>
    </>
  );
}
