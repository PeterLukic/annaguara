import type {SVGProps} from "react";

export function LotusMark({className, ...props}: SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      viewBox="0 0 64 64"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <path
        d="M32 44.5c-1.6-9.4 1.5-18 9.2-25.8 2.8 10.1-.3 18.7-9.2 25.8Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <path
        d="M31.8 44.6c-8.6-4-13.6-11.7-14.9-23 9.4 4.7 14.3 12.4 14.9 23Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <path
        d="M32 44.5c-4.1-9-4.1-18.7 0-29.2 4.1 10.5 4.1 20.2 0 29.2Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <path
        d="M31.7 45.1c-10 .2-18.4-4.3-25.1-13.4 10.5-.1 18.8 4.4 25.1 13.4Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <path
        d="M32.3 45.1c10 .2 18.4-4.3 25.1-13.4-10.5-.1-18.8 4.4-25.1 13.4Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <path
        d="M12.5 48.5c12 3.2 27 3.2 39 0"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}
