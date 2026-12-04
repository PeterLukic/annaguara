import {LotusMark} from "@/components/ui/lotus-mark";

export default function Loading() {
  return (
    <div aria-label="Loading" className="flex min-h-[55svh] items-center justify-center bg-[#fff8ee]" role="status">
      <LotusMark className="h-14 w-14 animate-pulse text-[#bc795b]" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
