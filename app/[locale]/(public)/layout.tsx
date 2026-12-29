import type {ReactNode} from "react";

import {connection} from "next/server";
import {ServiceScope} from "@/components/demo/demo-provider";
import {getPublicServices} from "@/lib/services/catalog";
import {servicesDataMode} from "@/lib/services/mode";
import {Footer} from "@/components/layout/footer";
import {Header} from "@/components/layout/header";

export default async function PublicLayout({children}: {children: ReactNode}) {
  const persistent = servicesDataMode() === "supabase";
  if (persistent) await connection();
  const catalog = persistent ? await getPublicServices().catch(() => null) : undefined;
  return (
    <ServiceScope catalog={catalog === null ? [] : catalog} unavailable={catalog === null}>
      <div className="min-h-screen overflow-x-clip bg-[#fff8ee]">
        <Header />
        <main id="main-content">{children}</main>
        <Footer />
      </div>
    </ServiceScope>
  );
}
