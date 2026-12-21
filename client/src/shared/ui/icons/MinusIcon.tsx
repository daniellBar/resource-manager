import { SVGProps } from "react";

export const MinusIcon = ({
  className = "h-3 w-3",
  ...props
}: SVGProps<SVGSVGElement>) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      className={className}
      aria-hidden
      {...props}
    >
      <path d="M3.5 8h9" />
    </svg>
  );
};
