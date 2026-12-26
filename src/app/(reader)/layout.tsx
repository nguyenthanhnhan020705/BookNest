import type { ReactNode } from "react";
import { KeepSignedIn } from "@/components/layout/keep-signed-in";
import { ThemeScript } from "@/components/layout/theme";
import { getSettings, isSessionRefreshDue, requireUser } from "@/lib/session";

/** Full screen: reading needs the space that the menu and header take elsewhere. */
export default async function ReaderLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const { theme } = await getSettings(user.id);
  return <><ThemeScript theme={theme} />{await isSessionRefreshDue() && <KeepSignedIn />}{children}</>;
}
