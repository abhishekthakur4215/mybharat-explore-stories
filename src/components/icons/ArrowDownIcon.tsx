import React from "react";

interface ArrowDownIconProps {
  className?: string;
  width?: number | string;
  height?: number | string;
}

export const ArrowDownIcon: React.FC<ArrowDownIconProps> = ({
  className,
  width = 18,
  height = 18,
  ...props
}) => {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      width={width}
      height={height}
      {...props}
    >
      <path
        d="M6 9L12 15L18 9"
        stroke="#000000"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
