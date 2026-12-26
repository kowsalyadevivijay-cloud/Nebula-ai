import { useId } from "react";

const STARS = [
  { cx: 28, cy: 36, r: 1.1, d: "2.6s", delay: "0.1s" },
  { cx: 58, cy: 24, r: 1.4, d: "3.2s", delay: "0.8s" },
  { cx: 92, cy: 20, r: 0.9, d: "2.9s", delay: "1.4s" },
  { cx: 148, cy: 22, r: 1.2, d: "3.5s", delay: "0.4s" },
  { cx: 192, cy: 30, r: 1.5, d: "2.7s", delay: "1.1s" },
  { cx: 214, cy: 62, r: 1.0, d: "3.8s", delay: "0.2s" },
  { cx: 24, cy: 84, r: 1.3, d: "3.1s", delay: "1.7s" },
  { cx: 208, cy: 112, r: 0.9, d: "2.5s", delay: "0.6s" },
  { cx: 34, cy: 138, r: 1.0, d: "3.6s", delay: "1.2s" },
  { cx: 196, cy: 152, r: 1.4, d: "2.8s", delay: "0.3s" },
  { cx: 64, cy: 168, r: 1.1, d: "3.4s", delay: "1.9s" },
  { cx: 168, cy: 174, r: 0.9, d: "3.0s", delay: "0.9s" },
  { cx: 26, cy: 198, r: 1.2, d: "3.3s", delay: "0.5s" },
  { cx: 216, cy: 202, r: 1.1, d: "2.6s", delay: "1.6s" },
  { cx: 118, cy: 32, r: 0.9, d: "3.7s", delay: "1.0s" },
  { cx: 48, cy: 62, r: 1.0, d: "2.9s", delay: "2.1s" },
  { cx: 184, cy: 80, r: 1.3, d: "3.1s", delay: "0.7s" },
];

const VERTICES = [
  { cx: 88, cy: 138, delay: "0.06s", pulseDelay: "0.8s" },
  { cx: 88, cy: 70, delay: "0.24s", pulseDelay: "1.5s" },
  { cx: 152, cy: 138, delay: "0.42s", pulseDelay: "2.2s" },
  { cx: 152, cy: 70, delay: "0.6s", pulseDelay: "2.9s" },
];

const N_PATH = "M 88 138 L 88 70 L 152 138 L 152 70";
const ELLIPSE_SCALE_Y = 34 / 82;
const ELLIPSE_INV_SCALE_Y = 82 / 34;

export default function NebulaLogo({
  size = 240,
  showText = true,
  className = "",
  style,
}) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");

  const bgId = `${uid}-bg`;
  const clipId = `${uid}-clip`;
  const nebBlurId = `${uid}-neb-blur`;
  const nGradId = `${uid}-n-grad`;
  const nGlowId = `${uid}-n-glow`;
  const sigGlowId = `${uid}-sig-glow`;
  const starHaloId = `${uid}-star-halo`;
  const goldId = `${uid}-gold`;
  const cyanId = `${uid}-cyan`;
  const wordGradId = `${uid}-word-grad`;
  const wordMaskId = `${uid}-word-mask`;

  const emblemTransform = showText
    ? undefined
    : "translate(120 120) scale(1.14) translate(-120 -104)";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 240 240"
      role="img"
      aria-label="Nebula AI"
      className={`nebula-logo ${className}`.trim()}
      style={{ display: "block", userSelect: "none", ...style }}
      xmlns="http://www.w3.org/2000/svg"
    >
      <style>{`
        .nebula-logo .nl-twinkle {
          animation: nlTwinkle var(--d, 3s) ease-in-out var(--delay, 0s) infinite;
        }
        .nebula-logo .nl-nebula-a {
          transform-origin: 92px 92px;
          animation: nlDriftA 18s ease-in-out infinite alternate;
        }
        .nebula-logo .nl-nebula-b {
          transform-origin: 150px 118px;
          animation: nlDriftB 22s ease-in-out infinite alternate;
        }
        .nebula-logo .nl-nebula-c {
          transform-origin: 120px 104px;
          animation: nlSpinSlow 32s linear infinite;
        }
        .nebula-logo .nl-gold-spin {
          transform-origin: 0px 0px;
          animation: nlOrbitCW 14s linear infinite;
        }
        .nebula-logo .nl-cyan-spin {
          transform-origin: 0px 0px;
          animation: nlOrbitCCW 11s linear infinite;
        }
        .nebula-logo .nl-cyan-unspin {
          transform-origin: 0px 0px;
          animation: nlOrbitCW 11s linear infinite;
        }
        .nebula-logo .nl-draw {
          stroke-dasharray: 100;
          stroke-dashoffset: 100;
          animation: nlDraw 1.05s cubic-bezier(0.22, 1, 0.36, 1) 0.42s forwards;
        }
        .nebula-logo .nl-signal {
          stroke-dasharray: 16 120;
          stroke-dashoffset: 16;
          opacity: 0;
          animation: nlSignal 2.6s linear 1.5s infinite;
        }
        .nebula-logo .nl-vstar {
          transform-box: fill-box;
          transform-origin: center;
          opacity: 0;
          transform: scale(0);
          animation:
            nlPop 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) var(--delay, 0s) forwards,
            nlPulse 2.8s ease-in-out var(--pulse-delay, 1s) infinite;
        }
        .nebula-logo .nl-word-shift {
          animation: nlSlideWord 4.5s linear infinite;
        }

        @keyframes nlTwinkle {
          0%, 100% { opacity: 0.28; }
          50% { opacity: 0.95; }
        }
        @keyframes nlDriftA {
          0% { transform: translate(-4px, -3px) rotate(-6deg) scale(1); }
          100% { transform: translate(6px, 4px) rotate(8deg) scale(1.08); }
        }
        @keyframes nlDriftB {
          0% { transform: translate(5px, 3px) rotate(5deg) scale(1.04); }
          100% { transform: translate(-6px, -4px) rotate(-9deg) scale(0.96); }
        }
        @keyframes nlSpinSlow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes nlOrbitCW {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes nlOrbitCCW {
          from { transform: rotate(0deg); }
          to { transform: rotate(-360deg); }
        }
        @keyframes nlDraw {
          to { stroke-dashoffset: 0; }
        }
        @keyframes nlSignal {
          0% { stroke-dashoffset: 16; opacity: 0; }
          10% { opacity: 0.95; }
          75% { opacity: 0.95; }
          100% { stroke-dashoffset: -120; opacity: 0; }
        }
        @keyframes nlPop {
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes nlPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.78; transform: scale(1.12); }
        }
        @keyframes nlSlideWord {
          from { transform: translateX(0px); }
          to { transform: translateX(240px); }
        }

        @media (prefers-reduced-motion: reduce) {
          .nebula-logo * {
            animation: none !important;
          }
          .nebula-logo .nl-draw {
            stroke-dashoffset: 0 !important;
          }
          .nebula-logo .nl-vstar {
            opacity: 1 !important;
            transform: scale(1) !important;
          }
          .nebula-logo .nl-twinkle {
            opacity: 0.72 !important;
          }
          .nebula-logo .nl-signal {
            display: none !important;
          }
        }
        .reduced-motion .nebula-logo * {
          animation: none !important;
        }
        .reduced-motion .nebula-logo .nl-draw {
          stroke-dashoffset: 0 !important;
        }
        .reduced-motion .nebula-logo .nl-vstar {
          opacity: 1 !important;
          transform: scale(1) !important;
        }
        .reduced-motion .nebula-logo .nl-twinkle {
          opacity: 0.72 !important;
        }
        .reduced-motion .nebula-logo .nl-signal {
          display: none !important;
        }
      `}</style>

      <defs>
        <radialGradient id={bgId} cx="50%" cy="40%" r="72%">
          <stop offset="0%" stopColor="#1b1547" />
          <stop offset="58%" stopColor="#0d0a2a" />
          <stop offset="100%" stopColor="#07061a" />
        </radialGradient>

        <clipPath id={clipId}>
          <rect x="0" y="0" width="240" height="240" rx="48" ry="48" />
        </clipPath>

        <filter id={nebBlurId} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="16" />
        </filter>

        <linearGradient id={nGradId} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38c6ff" />
          <stop offset="50%" stopColor="#8b6cff" />
          <stop offset="100%" stopColor="#ff5fa8" />
        </linearGradient>

        <filter id={nGlowId} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="5.5" />
        </filter>

        <filter id={sigGlowId} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        <radialGradient id={starHaloId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="38%" stopColor="#b9a0ff" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#8b6cff" stopOpacity="0" />
        </radialGradient>

        <radialGradient id={goldId} cx="35%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#fff4c4" />
          <stop offset="50%" stopColor="#f5be4f" />
          <stop offset="100%" stopColor="#ad6808" />
        </radialGradient>

        <radialGradient id={cyanId} cx="35%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#d8f6ff" />
          <stop offset="52%" stopColor="#38c6ff" />
          <stop offset="100%" stopColor="#0a5f94" />
        </radialGradient>

        {showText && (
          <>
            <linearGradient
              id={wordGradId}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="0%"
              gradientUnits="objectBoundingBox"
            >
              <stop offset="0%" stopColor="#38c6ff" />
              <stop offset="25%" stopColor="#b9a0ff" />
              <stop offset="50%" stopColor="#ff5fa8" />
              <stop offset="75%" stopColor="#b9a0ff" />
              <stop offset="100%" stopColor="#38c6ff" />
            </linearGradient>

            <mask id={wordMaskId}>
              <rect x="0" y="0" width="240" height="240" fill="black" />
              <text
                x="120"
                y="207"
                textAnchor="middle"
                fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
                fontSize="26"
                fontWeight="700"
                letterSpacing="0.5"
                fill="white"
              >
                Nebula AI
              </text>
            </mask>
          </>
        )}
      </defs>

      <rect x="0" y="0" width="240" height="240" rx="48" ry="48" fill={`url(#${bgId})`} />

      <g clipPath={`url(#${clipId})`}>
        <g transform={emblemTransform}>
          <g filter={`url(#${nebBlurId})`}>
            <ellipse
              className="nl-nebula-a"
              cx="92"
              cy="92"
              rx="48"
              ry="30"
              fill="#38c6ff"
              opacity="0.22"
            />
            <ellipse
              className="nl-nebula-b"
              cx="150"
              cy="118"
              rx="46"
              ry="28"
              fill="#ff5fa8"
              opacity="0.2"
            />
            <ellipse
              className="nl-nebula-c"
              cx="120"
              cy="104"
              rx="52"
              ry="34"
              fill="#8b6cff"
              opacity="0.18"
            />
          </g>
        </g>

        <g>
          {STARS.map((s, i) => (
            <circle
              key={i}
              cx={s.cx}
              cy={s.cy}
              r={s.r}
              fill="#e9e4ff"
              className="nl-twinkle"
              style={{ "--d": s.d, "--delay": s.delay }}
            />
          ))}
        </g>

        <g transform={emblemTransform}>
          <g transform="translate(120 104)">
            <circle
              r="66"
              fill="none"
              stroke="rgba(245, 190, 79, 0.28)"
              strokeWidth="1.15"
              strokeDasharray="4 6"
            />
            <g className="nl-gold-spin">
              <circle cx="66" cy="0" r="8.5" fill="#f5be4f" opacity="0.22" />
              <circle cx="66" cy="0" r="4.8" fill={`url(#${goldId})`} />
            </g>
          </g>

          <g transform="translate(120 104) rotate(-22)">
            <ellipse
              rx="82"
              ry="34"
              fill="none"
              stroke="rgba(56, 198, 255, 0.34)"
              strokeWidth="1.15"
            />
            <g transform={`scale(1, ${ELLIPSE_SCALE_Y})`}>
              <g className="nl-cyan-spin">
                <g transform="translate(82 0)">
                  <g className="nl-cyan-unspin">
                    <g transform={`scale(1, ${ELLIPSE_INV_SCALE_Y})`}>
                      <circle r="9.5" fill="#38c6ff" opacity="0.24" />
                      <circle r="5.2" fill={`url(#${cyanId})`} />
                    </g>
                  </g>
                </g>
              </g>
            </g>
          </g>

          <g>
            <path
              d={N_PATH}
              pathLength="100"
              fill="none"
              stroke={`url(#${nGradId})`}
              strokeWidth="11"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter={`url(#${nGlowId})`}
              opacity="0.72"
              className="nl-draw"
            />
            <path
              d={N_PATH}
              pathLength="100"
              fill="none"
              stroke={`url(#${nGradId})`}
              strokeWidth="4.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="nl-draw"
            />
            <path
              d={N_PATH}
              pathLength="100"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter={`url(#${sigGlowId})`}
              className="nl-signal"
            />

            {VERTICES.map((v, idx) => (
              <g
                key={idx}
                className="nl-vstar"
                style={{ "--delay": v.delay, "--pulse-delay": v.pulseDelay }}
              >
                <circle cx={v.cx} cy={v.cy} r="14" fill={`url(#${starHaloId})`} />
                <path
                  d={`M ${v.cx} ${v.cy - 9} Q ${v.cx + 1.2} ${v.cy - 1.2} ${v.cx + 9} ${v.cy} Q ${v.cx + 1.2} ${v.cy + 1.2} ${v.cx} ${v.cy + 9} Q ${v.cx - 1.2} ${v.cy + 1.2} ${v.cx - 9} ${v.cy} Q ${v.cx - 1.2} ${v.cy - 1.2} ${v.cx} ${v.cy - 9} Z`}
                  fill="#ffffff"
                />
                <circle cx={v.cx} cy={v.cy} r="2.2" fill="#ffffff" />
              </g>
            ))}
          </g>
        </g>

        {showText && (
          <g>
            <text
              x="120"
              y="207"
              textAnchor="middle"
              fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
              fontSize="26"
              fontWeight="700"
              letterSpacing="0.5"
              fill="none"
              stroke="#8b6cff"
              strokeWidth="3"
              opacity="0.32"
              filter={`url(#${sigGlowId})`}
            >
              Nebula AI
            </text>
            <g mask={`url(#${wordMaskId})`}>
              <g className="nl-word-shift">
                <rect x="-240" y="176" width="240" height="44" fill={`url(#${wordGradId})`} />
                <rect x="0" y="176" width="240" height="44" fill={`url(#${wordGradId})`} />
              </g>
            </g>
          </g>
        )}
      </g>

      <rect
        x="0.75"
        y="0.75"
        width="238.5"
        height="238.5"
        rx="47.25"
        ry="47.25"
        fill="none"
        stroke="rgba(185, 160, 255, 0.22)"
        strokeWidth="1.5"
      />
    </svg>
  );
}
