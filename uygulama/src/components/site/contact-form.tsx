/**
 * İletişim formu (eski src/components/site/contact-form.tsx). Gönderim eski formla AYNI server action'a gider:
 * eylem("contact.submitContactMessage") — gizli alan, imzalı form damgası (en az 3 sn), şema, IP özeti ile gönderim
 * sınırı ve kayıt orada. Aynı şema gönderimden önce burada da denetlenir; hatalar alanların altında gösterilir.
 * Form damgası sayfa açılınca sunucudan alınır (eski sayfa onu HTML'e gömerdi): "iletisim" loader'ı.
 */
import { useEffect, useId, useRef, useState, type ComponentRef } from "react";
import { Platform, Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import { router } from "expo-router";
import { AlertCircle, CheckCircle2, ChevronDown, Loader2, Send } from "lucide-react-native";
import {
  CONTACT_LIMITS, CONTACT_TOPICS, contactFieldErrors, type ContactState, type ContactValues,
} from "@/lib/schemas-contact";
import { cn } from "../cn";
import { DisLink } from "../dis-link";
import { Ikon } from "../icon";
import { Select } from "../select";
import { btn, btnText } from "../ui";
import { eylem, form, veri } from "~/lib/api";
import { Alan, Kutu, OnayKutusu, alanAdi, control } from "./alan";
import { A } from "./prose";

const web = Platform.OS === "web";

type Errors = Partial<Record<keyof ContactValues, string>>;
type Values = { full_name: string; company: string; email: string; phone: string; topic: string; message: string; kvkk: boolean };
const ORDER: (keyof ContactValues)[] = ["full_name", "company", "email", "phone", "topic", "message", "kvkk"];
const EMPTY: Values = { full_name: "", company: "", email: "", phone: "", topic: "", message: "", kvkk: false };
/** Sunucuya ulaşılamazsa (eski action'ın TRY_LATER metni). */
const TRY_LATER = "Şu anda mesajınızı alamadık. Lütfen biraz sonra tekrar deneyin ya da bize e-posta veya telefonla ulaşın.";
const KVKK_LABEL = "Kişisel verilerimin bu talebi yanıtlamak amacıyla işlenmesine ilişkin KVKK Aydınlatma Metni (yeni sekmede açılır)’ni okudum.";

const focusEl = (el: unknown) => (el as { focus?: () => void } | null)?.focus?.();

export function ContactForm({ defaultTopic }: { defaultTopic?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const id = (k: string) => `${uid}-${k}`;
  const [values, setValues] = useState<Values>(EMPTY);
  const [stamp, setStamp] = useState("");
  const [state, setState] = useState<ContactState>(null);
  const [clientErrors, setClientErrors] = useState<Errors | null>(null);
  const [pending, setPending] = useState(false);
  const fields = useRef<Partial<Record<keyof ContactValues, unknown>>>({});
  const statusRef = useRef<ComponentRef<typeof View>>(null);

  // form damgası (sayfanın üretildiği an yerine formun açıldığı an; "en az 3 sn" kuralı aynı)
  useEffect(() => {
    veri<{ stamp: string }>("iletisim")
      .then((d) => setStamp(d.stamp))
      .catch(() => setStamp(""));
  }, []);
  // ?konu=demo gibi adres konuyu önceden seçer (statik HTML'de boş, tarayıcıda hemen dolar)
  useEffect(() => {
    if (defaultTopic && defaultTopic in CONTACT_TOPICS) setValues((v) => (v.topic ? v : { ...v, topic: defaultTopic }));
  }, [defaultTopic]);

  const errors: Errors = clientErrors ?? state?.fieldErrors ?? {};
  const success = Boolean(state?.ok);

  // Sunucudan hata dönünce ilk hatalı alana (yoksa hata kutusuna) odaklan; başarıda başarı kutusuna.
  useEffect(() => {
    if (!state) return;
    if (state.ok) return focusEl(statusRef.current);
    const first = ORDER.find((k) => state.fieldErrors?.[k]);
    if (first) focusEl(fields.current[first]);
    else focusEl(statusRef.current);
  }, [state]);

  const set = <K extends keyof Values>(k: K) => (v: Values[K]) => setValues((s) => ({ ...s, [k]: v }));

  async function submit() {
    if (pending) return;
    const found = contactFieldErrors(values);
    if (found) {
      setClientErrors(found);
      const first = ORDER.find((k) => found[k]);
      if (first) focusEl(fields.current[first]);
      return;
    }
    setClientErrors(null);
    setPending(true);
    try {
      const r = await eylem<ContactState>(
        "contact.submitContactMessage",
        null,
        form({
          stamp: state?.stamp ?? stamp,
          website: "",
          full_name: values.full_name,
          company: values.company,
          email: values.email,
          phone: values.phone,
          topic: values.topic,
          message: values.message,
          kvkk: values.kvkk ? "on" : undefined,
        }),
      );
      setState(r);
    } catch {
      setState({ error: TRY_LATER, stamp: state?.stamp });
    } finally {
      setPending(false);
    }
  }

  if (success) {
    return (
      <View ref={statusRef} tabIndex={-1} role="status" className="rounded-2xl border border-success/30 bg-success-soft p-6 focus:outline-none">
        <View className="flex flex-row items-center gap-2">
          <Ikon icon={CheckCircle2} className="size-6 text-success" />
          <Text className="text-lg font-semibold text-success">Mesajınız bize ulaştı</Text>
        </View>
        <Text className="mt-2 text-sm text-fg/80">
          Teşekkür ederiz. Talebinizi inceleyip verdiğiniz iletişim bilgileri üzerinden en kısa sürede size dönüş yapacağız.
        </Text>
        <View className="mt-5 flex flex-row flex-wrap gap-3">
          {web ? (
            <DisLink href="/" className={btn("secondary", "md")} textClassName={btnText("secondary", "md")}>Ana sayfaya dönün</DisLink>
          ) : (
            // telefonda site yok: form giriş ekranındaki "Hesap talep edin"den açılır
            <Pressable role="button" onPress={() => router.replace("/giris")} className={btn("secondary", "md")}>
              <Text className={btnText("secondary", "md")}>Giriş ekranına dönün</Text>
            </Pressable>
          )}
          <Pressable
            role="button"
            onPress={() => {
              // eski: başarı kutusu gizlenir, dönen damga kullanılmaya devam eder
              if (state?.stamp) setStamp(state.stamp);
              setState(null);
              setValues(EMPTY);
            }}
            className={btn("ghost", "md")}
          >
            <Text className={btnText("ghost", "md")}>Yeni mesaj yazın</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const described = (name: keyof ContactValues, hint = false) => (errors[name] ? `${id(name)}-err` : hint ? `${id(name)}-hint` : undefined);
  const inv = (name: keyof ContactValues) => Boolean(errors[name]);
  const ref = (name: keyof ContactValues) => (el: unknown) => {
    fields.current[name] = el;
  };
  const text = (name: "full_name" | "company" | "email" | "phone", label: string, extra: Partial<TextInputProps>, optional?: boolean, hint?: boolean) => (
    <Kutu
      ref={ref(name) as never}
      nativeID={id(name)}
      value={values[name]}
      onChangeText={set(name)}
      onSubmitEditing={() => void submit()}
      aria-label={alanAdi(label, optional)}
      invalid={inv(name)}
      aria-describedby={described(name, hint)}
      className="h-11"
      {...extra}
    />
  );

  return (
    <View className="gap-5" aria-describedby="form-required-note">
      <Text nativeID="form-required-note" className="text-sm text-muted">
        <Text aria-hidden className="text-danger">*</Text> ile işaretli alanlar zorunludur.
      </Text>

      {state?.error && (
        <View ref={statusRef} tabIndex={-1} role="alert" className="flex flex-row items-start gap-2 rounded-lg bg-danger-soft px-3 py-2.5 focus:outline-none">
          <Ikon icon={AlertCircle} className="mt-0.5 size-4 shrink-0 text-danger" />
          <Text className="shrink text-sm text-danger">{state.error}</Text>
        </View>
      )}

      {/* Gizli alan (honeypot): insanlar görmez, ekran okuyucular atlar; botlar doldurur. Bu istemci hep boş gönderir. */}
      {web && (
        <View aria-hidden className="pointer-events-none absolute -left-[10000px] top-auto size-px overflow-hidden">
          <Text>Web siteniz (bu alanı boş bırakın)</Text>
          <TextInput nativeID="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </View>
      )}

      <View className={cn("gap-5", web ? "grid sm:grid-cols-2" : "flex flex-col")}>
        <Alan id={id("full_name")} label="Ad soyad" required error={errors.full_name}>
          {text("full_name", "Ad soyad", { autoComplete: "name", autoCapitalize: "words", maxLength: CONTACT_LIMITS.name })}
        </Alan>
        <Alan id={id("company")} label="Firma" optional error={errors.company}>
          {text("company", "Firma", { autoComplete: "organization", maxLength: CONTACT_LIMITS.company }, true)}
        </Alan>
        <Alan id={id("email")} label="E-posta" required error={errors.email}>
          {text("email", "E-posta", { inputMode: "email", keyboardType: "email-address", autoComplete: "email", autoCapitalize: "none", maxLength: CONTACT_LIMITS.email, spellCheck: false })}
        </Alan>
        <Alan id={id("phone")} label="Telefon" optional error={errors.phone} hint="Örn. 0532 123 45 67">
          {text("phone", "Telefon", { inputMode: "tel", keyboardType: "phone-pad", autoComplete: "tel", maxLength: CONTACT_LIMITS.phone }, true, true)}
        </Alan>
      </View>

      <Alan id={id("topic")} label="Konu" required error={errors.topic}>
        <View className="relative" ref={ref("topic") as never}>
          <Select
            id={id("topic")}
            name="topic"
            value={values.topic}
            onValueChange={set("topic")}
            placeholder="Seçin…"
            options={Object.entries(CONTACT_TOPICS).map(([value, label]) => ({ value, label }))}
            aria-label="Konu"
            aria-invalid={inv("topic")}
            aria-describedby={described("topic")}
            className={cn(control, "h-11 appearance-none pr-9")}
          />
          <Ikon icon={ChevronDown} className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted" />
        </View>
      </Alan>

      <Alan
        id={id("message")}
        label="Mesajınız"
        required
        error={errors.message}
        hint={
          <>
            Projeniz, hizmet alanı ve personel sayısı gibi bilgiler hızlı dönüş yapmamıza yardımcı olur.{" "}
            <Text className="tabular-nums">({values.message.length}/{CONTACT_LIMITS.message})</Text>
          </>
        }
      >
        <Kutu
          ref={ref("message") as never}
          nativeID={id("message")}
          multiline
          numberOfLines={6}
          maxLength={CONTACT_LIMITS.message}
          value={values.message}
          onChangeText={set("message")}
          aria-label="Mesajınız"
          invalid={inv("message")}
          aria-describedby={described("message", true)}
          textAlignVertical="top"
          className="py-2.5"
          style={web ? undefined : { minHeight: 140 }}
        />
      </Alan>

      <View>
        <View className="flex flex-row items-start gap-3">
          <OnayKutusu
            id={id("kvkk")}
            checked={values.kvkk}
            onChange={set("kvkk")}
            label={KVKK_LABEL}
            invalid={inv("kvkk")}
            describedBy={errors.kvkk ? `${id("kvkk")}-err` : undefined}
            className="mt-0.5"
          />
          <Text className="shrink text-sm leading-relaxed text-fg">
            <Text onPress={() => set("kvkk")(!values.kvkk)}>Kişisel verilerimin bu talebi yanıtlamak amacıyla işlenmesine ilişkin </Text>
            <A href="/kvkk-aydinlatma-metni" target="_blank" className="font-medium text-brand underline underline-offset-2 hover:text-brand-hover">
              KVKK Aydınlatma Metni{web ? <Text className="sr-only"> (yeni sekmede açılır)</Text> : null}
            </A>
            <Text onPress={() => set("kvkk")(!values.kvkk)}>’ni okudum.</Text>
            <Text aria-hidden className="ml-0.5 text-danger">*</Text>
          </Text>
        </View>
        {errors.kvkk ? (
          <View nativeID={`${id("kvkk")}-err`} className="mt-1.5 flex flex-row items-center gap-1 pl-8">
            <Ikon icon={AlertCircle} className="size-3.5 shrink-0 text-danger" />
            <Text className="shrink text-xs font-medium text-danger"> {errors.kvkk}</Text>
          </View>
        ) : null}
      </View>

      <View className="flex flex-row">
        <Pressable
          role="button"
          disabled={pending}
          aria-disabled={pending}
          onPress={() => void submit()}
          className={btn("primary", "lg", "w-full sm:w-auto")}
        >
          <Ikon icon={pending ? Loader2 : Send} className={cn("size-5", btnText("primary", "lg"), pending && "animate-spin")} />
          <Text className={btnText("primary", "lg")}>{pending ? "Gönderiliyor…" : "Mesajı gönder"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

