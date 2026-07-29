type YouTubePlayIconProps = {
  width?: number;
  height?: number;
  className?: string;
};

/** YouTube-style play button from Figma (successtory-myb, node 396:18472). */
export function YouTubePlayIcon({
  width = 70,
  height = 49,
  className,
}: YouTubePlayIconProps) {
  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox="0 0 70 49.1489"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M68.5372 41.4742C67.7322 44.4952 65.3605 46.8742 62.3485 47.6816C56.8897 49.1489 35 49.1489 35 49.1489C35 49.1489 13.1104 49.1489 7.65144 47.6816C4.63973 46.8742 2.26767 44.4952 1.46273 41.4742C0 35.9987 0 24.5745 0 24.5745C0 24.5745 0 13.1504 1.46273 7.67441C2.26767 4.65369 4.63973 2.27475 7.65144 1.467C13.1104 0 35 0 35 0C35 0 56.8897 0 62.3485 1.467C65.3605 2.27475 67.7322 4.65369 68.5372 7.67441C70 13.1504 70 24.5745 70 24.5745C70 24.5745 70 35.9987 68.5372 41.4742Z"
        fill="#ED1D24"
      />
      <path
        d="M27.8409 14.202L46.1364 24.5738L27.8409 34.9466V14.202Z"
        fill="white"
      />
    </svg>
  );
}
