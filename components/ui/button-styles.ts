export type ButtonVariant = "primary" | "secondary" | "light" | "text";

export function buttonStyles(variant: ButtonVariant = "primary") {
  const base =
    "inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3 text-sm font-semibold tracking-[0.01em] transition duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#493426] disabled:cursor-not-allowed disabled:opacity-55";

  const variants: Record<ButtonVariant, string> = {
    primary:
      "bg-[#493426] text-white shadow-[0_12px_30px_rgba(73,52,38,0.2)] hover:-translate-y-0.5 hover:bg-[#684a35] hover:shadow-[0_16px_34px_rgba(73,52,38,0.25)]",
    secondary:
      "border border-[#493426]/25 bg-white/70 text-[#493426] backdrop-blur hover:border-[#493426]/60 hover:bg-white",
    light:
      "bg-[#fff8ee] text-[#493426] shadow-[0_12px_30px_rgba(73,52,38,0.16)] hover:-translate-y-0.5 hover:bg-white",
    text: "min-h-0 rounded-none px-0 py-1 text-[#493426] underline decoration-[#c9a96e] decoration-1 underline-offset-8 hover:decoration-2",
  };

  return `${base} ${variants[variant]}`;
}
