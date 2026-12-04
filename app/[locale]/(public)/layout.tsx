import type {ReactNode} from "react";

import {Footer} from "@/components/layout/footer";
import {Header} from "@/components/layout/header";

export default function PublicLayout({children}: {children: ReactNode}) {
  return (
    <div className="min-h-screen overflow-x-clip bg-[#fff8ee]">
      <Header />
      <main id="main-content">{children}</main>
      <Footer />
    </div>
  );
}
