import {ChevronDown} from "lucide-react";
import type {ComponentProps} from "react";

export function SelectField({className = "", ...props}: ComponentProps<"select">) {
  return (
    <span className="relative block min-w-0">
      <select {...props} className={`field-input field-input--select min-w-0 appearance-none truncate ${className}`.trim()} />
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-[10px] top-1/2 -translate-y-1/2 text-[#493426]"
        focusable="false"
        size={16}
      />
    </span>
  );
}
