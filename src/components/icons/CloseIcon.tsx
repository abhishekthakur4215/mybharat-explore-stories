import React from "react";

interface CloseIconProps {
  className?: string;
  width?: number | string;
  height?: number | string;
}

export const CloseIcon: React.FC<CloseIconProps> = ({
  className,
  width = 20,
  height = 20,
  ...props
}) => {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      width={width}
      height={height}
      {...props}
    >
      <g clipPath="url(#clip0_4129_5074)">
        <path
          d="M15.8334 5.3415L14.6584 4.1665L10.0001 8.82484L5.34175 4.1665L4.16675 5.3415L8.82508 9.99984L4.16675 14.6582L5.34175 15.8332L10.0001 11.1748L14.6584 15.8332L15.8334 14.6582L11.1751 9.99984L15.8334 5.3415Z"
          fill="#212121"
        />
      </g>
      <defs>
        <clipPath id="clip0_4129_5074">
          <rect width="20" height="20" fill="white" />
        </clipPath>
      </defs>
    </svg>
  );
};
