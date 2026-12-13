/**
 * Profil (eski panel src/app/(app)/profil/page.tsx): hesap bilgileri, parola değişikliği (auth.changeOwnPassword),
 * dar ekranda "Çıkış yap" (auth.logoutAction). Veri: "profil" loader'ı (src/lib/loaders/operasyon-genel.ts → loadProfil).
 */
import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { LogOut } from "lucide-react-native";
import type { ProfilData } from "@/lib/loaders/operasyon-genel";
import type { ActionState } from "@/lib/action-types";
import { changePasswordSchema } from "@/lib/schemas";
import { Form, PasswordField, SubmitButton } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { Badge, Card, CardHeader, Notice, PageHeader, cn } from "~/components/ui";
import { Ekran, useBaslik } from "~/components/operasyon/ortak";
import { eylem } from "~/lib/api";
import { cikisYap } from "~/lib/cikis";
import { useVeri } from "~/lib/use-veri";

const web = Platform.OS === "web";

function ChangePasswordForm() {
  return (
    <Form
      schema={changePasswordSchema}
      defaultValues={{ password: "", confirm: "" }}
      action={(values) => eylem<ActionState>("auth.changeOwnPassword", values)}
      className="max-w-md gap-4 p-5"
    >
      <PasswordField name="password" label="Yeni parola" autoComplete="new-password" required hint="En az 8 karakter" />
      <PasswordField name="confirm" label="Yeni parola (tekrar)" autoComplete="new-password" required />
      <SubmitButton className="self-start">Parolayı değiştir</SubmitButton>
    </Form>
  );
}

export default function Profil() {
  useBaslik("Profil");
  const v = useVeri<ProfilData>("profil");
  const [busy, setBusy] = useState(false);
  return (
    <Ekran v={v} header>
      {({ user, rows, mustChange }) => (
        <>
          <PageHeader
            title="Profil"
            description="Hesap bilgileriniz ve parola değişikliği."
            actions={<Badge tone={user.kind === "staff" ? "brand" : "neutral"}>{user.kind === "staff" ? "Merkez" : "Müşteri"}</Badge>}
          />
          {mustChange && (
            <View className="mb-6">
              <Notice tone="warning">Geçici parolayla giriş yaptınız. Lütfen aşağıdan kendi parolanızı belirleyin.</Notice>
            </View>
          )}
          <View className={cn("gap-6", web && "grid lg:grid-cols-2")}>
            <Card>
              <CardHeader title="Hesap bilgileri" description="Bilgileri merkez yönetir." />
              <View className="divide-y divide-border">
                {rows.map(([k, val], i) => (
                  <View key={k} className={cn("flex flex-row items-center justify-between gap-4 px-5 py-3 text-sm", !web && i > 0 && "border-t border-border")}>
                    <Text className="text-sm text-muted">{k}</Text>
                    <Text className="shrink text-right text-sm font-medium text-fg">{val}</Text>
                  </View>
                ))}
              </View>
            </Card>
            <Card>
              <CardHeader title="Parolayı değiştir" />
              <ChangePasswordForm />
            </Card>
          </View>
          <View className="mt-6 lg:hidden">
            <Pressable
              role="button"
              disabled={busy}
              onPress={async () => {
                setBusy(true);
                try {
                  await cikisYap();
                } finally {
                  setBusy(false);
                }
              }}
              className="flex w-full flex-row items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-sm font-medium text-danger"
            >
              <Ikon icon={LogOut} className="size-4 text-danger" />
              <Text className="text-sm font-medium text-danger">Çıkış yap</Text>
            </Pressable>
          </View>
        </>
      )}
    </Ekran>
  );
}
