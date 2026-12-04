import {Info} from "lucide-react";

export function DemoNotice({title, children}: {title: string; children: React.ReactNode}) {
  return (
    <aside className="flex items-start gap-3 rounded-2xl border border-[#c9a96e]/45 bg-[#f7ebd8] px-4 py-4 text-sm leading-6 text-[#493426] sm:px-5">
      <Info aria-hidden="true" className="mt-0.5 shrink-0 text-[#79523b]" size={19} />
      <p><strong className="font-semibold">{title}</strong> {children}</p>
    </aside>
  );
}
