type SectionHeadingProps = {
  eyebrow: string;
  title: string;
  description?: string;
  align?: "left" | "center";
  tone?: "dark" | "light";
};

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  tone = "dark",
}: SectionHeadingProps) {
  const centered = align === "center";
  const light = tone === "light";

  return (
    <div className={centered ? "mx-auto max-w-3xl text-center" : "max-w-2xl"}>
      <p
        className={`mb-4 text-xs font-bold uppercase tracking-[0.24em] ${
          light ? "text-[#edd7ad]" : "text-[#9d6047]"
        }`}
      >
        {eyebrow}
      </p>
      <h2
        className={`text-balance font-serif text-4xl leading-[1.08] tracking-[-0.025em] sm:text-5xl lg:text-6xl ${
          light ? "text-white" : "text-[#493426]"
        }`}
      >
        {title}
      </h2>
      {description ? (
        <p
          className={`mt-6 text-pretty text-base leading-7 sm:text-lg sm:leading-8 ${
            light ? "text-white/75" : "text-[#68584d]"
          }`}
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}
