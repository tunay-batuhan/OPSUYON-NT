/** Rol düzenleme; id "yeni" ise yeni rol formu (eski panel …/yetkiler/merkez-rolleri/[id]/page.tsx → role-pages RoleEditPage). */
import { RolEkrani } from "~/components/merkez/rol-formu";

export default function Page() {
  return <RolEkrani scope="staff" />;
}
