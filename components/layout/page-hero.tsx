import {LotusMark} from "@/components/ui/lotus-mark";

export function PageHero({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <section className="page-hero relative overflow-hidden border-b border-[#493426]/8 py-20 sm:py-24 lg:py-32">
      <LotusMark className="absolute -right-16 -top-20 h-80 w-80 rotate-12 text-[#c9a96e]/20 sm:h-[30rem] sm:w-[30rem]" />
      <div className="absolute bottom-0 left-[8%] h-28 w-28 rounded-full bg-[#bc795b]/8 blur-2xl" />
      <div className="page-shell relative">
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#9d6047]">{eyebrow}</p>
        <h1 className="mt-5 max-w-4xl text-balance font-serif text-[clamp(2.6rem,8vw,3rem)] leading-[0.98] tracking-[-0.035em] text-[#493426] sm:text-6xl lg:text-8xl">
          {title}
        </h1>
        <p className="mt-7 max-w-2xl text-pretty text-lg leading-8 text-[#68584d] sm:text-xl sm:leading-9">
          {description}
        </p>
      </div>
    </section>
  );
}
