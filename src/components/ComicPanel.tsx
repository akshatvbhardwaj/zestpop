"use client";

import React, { useRef, useCallback, useEffect } from "react";
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
  useInView,
  useReducedMotion,
  useMotionValue,
  type MotionValue,
} from "framer-motion";

export type PanelReactionType =
  | "slump"
  | "surprise"
  | "impact"
  | "electrified"
  | "finale";

export type SlideDirection =
  | "splash"
  | "from-right"
  | "from-left"
  | "from-slant-right"
  | "from-slant-left";

export interface IngredientPill {
  label: string;
  bgColor: string;
  textColor?: string;
  angle: number;
  /** Starting offset from the can explosion before scroll fans it into place */
  burstFrom: { x: number; y: number };
}

export interface ComicPanelProps {
  id: string;
  panelNumber: number;
  /** Image (.png/.webp/.jpg) or looping muted video (.mp4/.webm) path */
  mediaSrc: string;
  /** Optional explicit media type; auto-detected from extension if omitted */
  mediaType?: "image" | "video";
  /** Optional poster image when mediaType is "video" */
  posterSrc?: string;
  alt: string;
  reaction: PanelReactionType;
  /** Accent color for the comic gutter ribbon & corner issue box */
  accentColor: string;
  /** Comic page sliding/slanting entrance direction tied to scroll */
  slideDirection?: SlideDirection;
  /** Editorial comic narrator caption box (classic rectangular comic caption) */
  narratorCaption?: string;
  narratorAccent?: string;
  /** Primary comic sticker badge */
  badgeText?: string;
  badgeColor?: string;
  badgeTextColor?: string;
  badgeAngle?: number;
  subCopy?: string;
  subCopyColor?: string;
  /** Optional teaser link at bottom-right pulling the eye to the next beat */
  nextBeatCue?: {
    label: string;
    targetId: string;
    bgColor: string;
  };
  /** Overscan scale to neatly crop baked comic margins on Panels 1-4 */
  overscanScale?: number;
  /** CSS object-position for focal subject framing across desktop & mobile */
  objectPosition?: string;
  /** Mark Panel 1 as high priority LCP candidate */
  priority?: boolean;
  /** Panel 3 scroll-scrubbed exploding ingredient pills */
  ingredientPills?: IngredientPill[];
  /** Callback fired when this panel becomes the active chapter in view */
  onActiveChange?: (panelNumber: number, reaction: PanelReactionType) => void;
  /** Custom right-hand / foreground content (used by Panel 5 Launch Order Card) */
  children?: React.ReactNode;
}

const SPRING_STICKER = {
  type: "spring" as const,
  stiffness: 320,
  damping: 16,
};

function isVideoSource(src: string, mediaType?: "image" | "video"): boolean {
  if (mediaType) return mediaType === "video";
  return /\.(mp4|webm|mov)(\?.*)?$/i.test(src);
}

/** Crisp ink-outlined comic lightning bolt SVG for high contrast on any color */
export function ComicBoltIcon({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      className={`inline-block shrink-0 ${className}`}
      fill="none"
    >
      <polygon
        points="18,2 6,18 15,18 12,30 26,13 17,13"
        fill="#FF6B00"
        stroke="#121214"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Interactive comic sticker badge with spring hover-peel physics.
 */
export function ComicSticker({
  children,
  bgColor = "#FACC15",
  textColor = "#121214",
  baseRotate = -2,
  className = "",
}: {
  children: React.ReactNode;
  bgColor?: string;
  textColor?: string;
  baseRotate?: number;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const hoverRotate = baseRotate >= 0 ? baseRotate + 3.5 : baseRotate - 3.5;

  return (
    <motion.div
      style={{
        backgroundColor: bgColor,
        color: textColor,
        rotate: baseRotate,
      }}
      whileHover={
        prefersReducedMotion
          ? undefined
          : {
              y: -5,
              scale: 1.08,
              rotate: hoverRotate,
              transition: { type: "spring", stiffness: 420, damping: 15 },
            }
      }
      className={`comic-border comic-shadow comic-halftone select-none cursor-pointer ${className}`}
    >
      {children}
    </motion.div>
  );
}

/**
 * Panel 3: Single scroll-scrubbed exploding ingredient pill fanning diagonally out from the can!
 */
function ScrubbedIngredientPill({
  pill,
  index,
  scrollProgress,
  prefersReducedMotion,
}: {
  pill: IngredientPill;
  index: number;
  scrollProgress: MotionValue<number>;
  prefersReducedMotion: boolean | null;
}) {
  const start = 0.22 + index * 0.055;
  const end = start + 0.18;

  const x = useTransform(scrollProgress, [start, end], [pill.burstFrom.x, 0]);
  const y = useTransform(scrollProgress, [start, end], [pill.burstFrom.y, 0]);
  const scale = useTransform(scrollProgress, [start, end], [0.25, 1]);
  const opacity = useTransform(scrollProgress, [start, start + 0.07], [0, 1]);
  const rotate = useTransform(
    scrollProgress,
    [start, end],
    [pill.angle * 4, pill.angle]
  );

  return (
    <motion.div
      style={
        prefersReducedMotion
          ? undefined
          : { x, y, scale, opacity, rotate }
      }
      className="will-change-transform"
    >
      <ComicSticker
        bgColor={pill.bgColor}
        textColor={pill.textColor ?? "#121214"}
        baseRotate={pill.angle}
        className="px-3.5 py-1.5 sm:px-5 sm:py-2"
      >
        <span className="font-comic-display text-xs tracking-wide sm:text-base">
          {pill.label}
        </span>
      </ComicSticker>
    </motion.div>
  );
}

/**
 * Panel 1: Heavy 3PM fatigue vignette that subtly deepens as you scroll through the slump
 */
function SlumpAtmosphereOverlay({
  scrollProgress,
  prefersReducedMotion,
}: {
  scrollProgress: MotionValue<number>;
  prefersReducedMotion: boolean | null;
}) {
  const vignetteOpacity = useTransform(scrollProgress, [0, 0.55, 1], [0.25, 0.58, 0.72]);

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-15"
      style={{
        opacity: prefersReducedMotion ? 0.35 : vignetteOpacity,
        background:
          "radial-gradient(ellipse at 50% 45%, transparent 40%, rgba(18, 18, 20, 0.78) 100%)",
      }}
    />
  );
}

/**
 * Panel 2: Electric-lime aura blooming on scroll + jagged ?! starburst with 3 radiating yellow/lime manga shock lines
 */
function SurpriseStarburstOverlay({
  scrollProgress,
  isInView,
  prefersReducedMotion,
}: {
  scrollProgress: MotionValue<number>;
  isInView: boolean;
  prefersReducedMotion: boolean | null;
}) {
  // Electric lime aura grows and glows dramatically as you scroll into the discovery beat
  const auraScale = useTransform(scrollProgress, [0.18, 0.55, 0.85], [0.7, 1.32, 1.1]);
  const burstScale = useTransform(scrollProgress, [0.24, 0.42, 0.55], [0, 1.24, 1]);
  const burstRotate = useTransform(scrollProgress, [0.24, 0.42, 0.65], [-26, 7, -4]);
  const burstOpacity = useTransform(scrollProgress, [0.23, 0.3], [0, 1]);

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
      aria-hidden="true"
    >
      {/* Pulsing electric-lime radial glow positioned over the ZESTPOP can */}
      <motion.div
        className="absolute right-[13%] top-[18%] h-[62%] w-[34%] rounded-full sm:right-[15%] sm:w-[30%] will-change-transform"
        style={{
          scale: prefersReducedMotion ? 1 : auraScale,
          background:
            "radial-gradient(circle, rgba(163, 230, 53, 0.86) 0%, rgba(163, 230, 53, 0.32) 45%, rgba(163, 230, 53, 0) 74%)",
          mixBlendMode: "screen",
        }}
        animate={
          prefersReducedMotion
            ? { opacity: 0.45 }
            : { opacity: [0.25, 0.68, 0.25] }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 1.9, repeat: Infinity, ease: "easeInOut" }
        }
      />

      {/* Jagged Comic Starburst ?! positioned cleanly above Kai's head (clear of baked HMM? bubble) */}
      <motion.div
        style={
          prefersReducedMotion
            ? { opacity: isInView ? 1 : 0 }
            : {
                scale: burstScale,
                rotate: burstRotate,
                opacity: burstOpacity,
              }
        }
        className="absolute left-[26%] top-[8%] w-32 sm:left-[28%] sm:top-[8%] sm:w-44 md:w-52 will-change-transform"
      >
        <svg
          viewBox="0 0 240 200"
          className="h-auto w-full overflow-visible drop-shadow-[5px_5px_0px_#121214]"
          fill="none"
        >
          {/* 3 radiating yellow/lime manga shock lines */}
          <path d="M28 52 L2 22" stroke="#A3E635" strokeWidth="10" strokeLinecap="square" />
          <path d="M28 52 L2 22" stroke="#121214" strokeWidth="3.5" strokeLinecap="square" />
          <path d="M112 24 L118 -8" stroke="#FACC15" strokeWidth="10" strokeLinecap="square" />
          <path d="M112 24 L118 -8" stroke="#121214" strokeWidth="3.5" strokeLinecap="square" />
          <path d="M206 54 L238 26" stroke="#A3E635" strokeWidth="10" strokeLinecap="square" />
          <path d="M206 54 L238 26" stroke="#121214" strokeWidth="3.5" strokeLinecap="square" />

          {/* Outer jagged starburst polygon */}
          <polygon
            points="120,16 140,48 178,28 172,68 214,76 184,106 210,140 168,142 172,182 134,158 112,190 96,154 54,174 66,136 26,128 58,98 32,64 74,66 78,26 108,48"
            fill="#A3E635"
            stroke="#121214"
            strokeWidth="6"
            strokeLinejoin="miter"
          />
          {/* Inner sunlit yellow burst */}
          <polygon
            points="120,38 135,62 162,48 158,76 186,84 166,105 182,128 154,130 154,156 128,140 112,162 100,138 72,150 82,124 54,118 76,98 58,76 86,76 90,50 110,64"
            fill="#FACC15"
            stroke="#121214"
            strokeWidth="3.5"
            strokeLinejoin="miter"
          />
          <text
            x="120"
            y="124"
            textAnchor="middle"
            fill="#121214"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            paintOrder="stroke"
            style={{
              fontFamily: "var(--font-comic-head), Impact, sans-serif",
              fontSize: "66px",
              fontWeight: 900,
              letterSpacing: "2px",
            }}
          >
            ?!
          </text>
        </svg>
      </motion.div>
    </div>
  );
}

/**
 * Panel 3: Translucent white/orange impact flash frame (0.35s) + scroll-driven fizzy bubbles exploding upward
 */
function ImpactFlashOverlay({
  isInView,
  scrollProgress,
  prefersReducedMotion,
}: {
  isInView: boolean;
  scrollProgress: MotionValue<number>;
  prefersReducedMotion: boolean | null;
}) {
  const fizzY = useTransform(scrollProgress, [0.15, 0.85], [130, -140]);
  const fizzScale = useTransform(scrollProgress, [0.15, 0.5, 0.85], [0.5, 1.2, 0.9]);

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
      aria-hidden="true"
    >
      {/* Single 0.35s translucent white/orange impact flash on viewport entry */}
      {!prefersReducedMotion && (
        <motion.div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 52% 48%, rgba(255, 255, 255, 0.92) 0%, rgba(255, 107, 0, 0.65) 58%, rgba(255, 107, 0, 0.2) 100%)",
          }}
          initial={{ opacity: 0 }}
          animate={isInView ? { opacity: [0.85, 0] } : { opacity: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
        />
      )}

      {/* Scroll-driven fizzy citrus bubbles spraying out of the cracked can */}
      {!prefersReducedMotion && (
        <motion.div
          style={{ y: fizzY, scale: fizzScale }}
          className="absolute inset-0 will-change-transform"
        >
          {[
            { left: "48%", top: "42%", size: 22, bg: "#FF6B00" },
            { left: "58%", top: "30%", size: 16, bg: "#A3E635" },
            { left: "69%", top: "22%", size: 26, bg: "#FACC15" },
            { left: "78%", top: "38%", size: 18, bg: "#FF6B00" },
            { left: "63%", top: "14%", size: 14, bg: "#A3E635" },
            { left: "34%", top: "24%", size: 15, bg: "#FACC15" },
            { left: "86%", top: "26%", size: 20, bg: "#A3E635" },
          ].map((b, idx) => (
            <span
              key={idx}
              style={{
                left: b.left,
                top: b.top,
                width: b.size,
                height: b.size,
                backgroundColor: b.bg,
              }}
              className="absolute rounded-full border-[2.5px] border-[#121214] shadow-[2px_2px_0px_#121214]"
            >
              <span className="absolute left-[22%] top-[18%] h-[28%] w-[28%] rounded-full bg-white/95" />
            </span>
          ))}
        </motion.div>
      )}
    </div>
  );
}

/**
 * Panel 4: Electrified transformation — scroll-intensifying radial speed-lines + energy shockwave + crisp WHOA! ⚡ sticker
 */
function ElectrifiedOverlay({
  scrollProgress,
  prefersReducedMotion,
}: {
  scrollProgress: MotionValue<number>;
  prefersReducedMotion: boolean | null;
}) {
  const raysRotate = useTransform(scrollProgress, [0, 1], [-18, 22]);
  const raysScale = useTransform(scrollProgress, [0.15, 0.5, 0.85], [1.18, 1.0, 1.15]);
  const whoaScale = useTransform(scrollProgress, [0.24, 0.42, 0.54], [0, 1.22, 1]);
  const whoaRotate = useTransform(scrollProgress, [0.24, 0.42, 0.72], [-22, 9, 4]);
  const whoaOpacity = useTransform(scrollProgress, [0.23, 0.3], [0, 1]);
  const shockScale = useTransform(scrollProgress, [0.2, 0.55, 0.85], [0.55, 1.35, 1.05]);

  const rays = Array.from({ length: 32 }, (_, i) => ({
    angleDeg: (i * 360) / 32,
    isMajor: i % 2 === 0,
    id: i,
  }));

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
      aria-hidden="true"
    >
      {/* Expanding citrus-gold shockwave behind Kai scrubbed by scroll */}
      <motion.div
        className="absolute left-1/2 top-1/2 h-[72vh] w-[72vh] -translate-x-1/2 -translate-y-1/2 rounded-full will-change-transform"
        style={{
          scale: prefersReducedMotion ? 1 : shockScale,
          background:
            "radial-gradient(circle, rgba(250,204,21,0.55) 0%, rgba(255,107,0,0.28) 48%, rgba(255,107,0,0) 72%)",
          mixBlendMode: "screen",
        }}
        animate={
          prefersReducedMotion
            ? { opacity: 0.35 }
            : { opacity: [0.3, 0.75, 0.3] }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 1.5, repeat: Infinity, ease: "easeInOut" }
        }
      />

      {/* Swirling & pulsing radial manga speed-lines around viewport edges */}
      <motion.svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full will-change-transform"
        style={
          prefersReducedMotion
            ? undefined
            : { rotate: raysRotate, scale: raysScale }
        }
        animate={
          prefersReducedMotion
            ? { opacity: 0.28 }
            : { opacity: [0.28, 0.62, 0.28] }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 1.6, repeat: Infinity, ease: "easeInOut" }
        }
      >
        <g transform="translate(500 500)">
          {rays.map((ray) => (
            <polygon
              key={ray.id}
              points={
                ray.isMajor
                  ? "-15,-760 15,-760 0,-365"
                  : "-7,-760 7,-760 0,-420"
              }
              fill={ray.isMajor ? "#121214" : "#FACC15"}
              fillOpacity={ray.isMajor ? 0.54 : 0.82}
              transform={`rotate(${ray.angleDeg})`}
            />
          ))}
        </g>
      </motion.svg>

      {/* Sunlit-yellow WHOA! reaction sticker with crisp ink-outlined lightning bolt */}
      <motion.div
        style={
          prefersReducedMotion
            ? { opacity: 1 }
            : { scale: whoaScale, rotate: whoaRotate, opacity: whoaOpacity }
        }
        className="absolute right-4 top-5 sm:right-8 sm:top-7 md:right-10 will-change-transform"
      >
        <div className="comic-border-4 comic-shadow comic-halftone flex items-center gap-1.5 bg-[#FACC15] px-5 py-2.5 sm:px-7 sm:py-3">
          <span className="font-comic-title block text-3xl leading-none text-[#121214] sm:text-5xl">
            WHOA!
          </span>
          <ComicBoltIcon className="h-7 w-7 sm:h-10 sm:w-10" />
        </div>
      </motion.div>
    </div>
  );
}

/**
 * Panel 5: Floating rooftop citrus & sparkle zine badges orbiting smoothly
 */
function FinaleSparkleBadges({
  scrollProgress,
  prefersReducedMotion,
}: {
  scrollProgress: MotionValue<number>;
  prefersReducedMotion: boolean | null;
}) {
  const badgeYTop = useTransform(scrollProgress, [0, 1], [36, -24]);
  const badgeYBottom = useTransform(scrollProgress, [0, 1], [48, -16]);

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
      aria-hidden="true"
    >
      <motion.div
        style={prefersReducedMotion ? undefined : { y: badgeYTop }}
        className="absolute left-4 top-5 hidden sm:block md:left-8 md:top-7"
      >
        <motion.div
          animate={
            prefersReducedMotion
              ? undefined
              : { y: [0, -5, 0], rotate: [-4, 2, -4] }
          }
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        >
          <div className="comic-border comic-shadow-sm bg-[#A3E635] px-3.5 py-1.5 text-[#121214]">
            <span className="font-comic-display text-xs tracking-wider sm:text-sm">
              ✦ REAL CITRUS + GINGER ✦
            </span>
          </div>
        </motion.div>
      </motion.div>

      <motion.div
        style={prefersReducedMotion ? undefined : { y: badgeYBottom }}
        className="absolute bottom-7 left-4 hidden lg:block lg:left-8"
      >
        <motion.div
          animate={prefersReducedMotion ? undefined : { y: [0, -5, 0] }}
          transition={{
            duration: 3,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 0.6,
          }}
        >
          <div className="comic-border comic-shadow-sm flex items-center gap-1.5 -rotate-2 bg-[#FACC15] px-4 py-1.5 text-[#121214]">
            <span className="font-comic-title text-xl tracking-wider">
              ZERO CRASH • 100% SPARK
            </span>
            <ComicBoltIcon className="h-5 w-5" />
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

export default function ComicPanel({
  id,
  panelNumber,
  mediaSrc,
  mediaType,
  posterSrc,
  alt,
  reaction,
  accentColor,
  slideDirection = "splash",
  narratorCaption,
  narratorAccent = "#FACC15",
  badgeText,
  badgeColor = "#FACC15",
  badgeTextColor = "#121214",
  badgeAngle = -2,
  subCopy,
  subCopyColor = "#F4F4F5",
  nextBeatCue,
  overscanScale = 1.15,
  objectPosition = "center center",
  priority = false,
  ingredientPills,
  onActiveChange,
  children,
}: ComicPanelProps) {
  const trackRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  // Viewport detection for active chapter tracking & reaction replays
  const isInView = useInView(stageRef, { once: false, amount: 0.55 });
  const prevInViewRef = useRef(false);

  useEffect(() => {
    if (isInView && !prevInViewRef.current) {
      onActiveChange?.(panelNumber, reaction);
    }
    prevInViewRef.current = isInView;
  }, [isInView, onActiveChange, panelNumber, reaction]);

  // Pinned scrollytelling runway: 0 = track enters viewport bottom, 1 = track leaves viewport top
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start end", "end start"],
  });

  // Responsive spring smoothing for buttery scrub feel
  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 170,
    damping: 26,
    mass: 0.22,
  });

  // Dramatic comic-book page board sliding & slanting choreography:
  // Enters boldly across the halftone paper gutter (0.04 -> 0.28), pins squarely (0.28 -> 0.72), exits cleanly (0.72 -> 0.96)
  const slideConfigs: Record<
    SlideDirection,
    {
      points: number[];
      x: string[];
      y: string[];
      rotate: number[];
      scale: number[];
      opacity: number[];
    }
  > = {
    splash: {
      points: [0, 0.5, 0.78, 0.98],
      x: ["0%", "0%", "-6%", "-18%"],
      y: ["0%", "0%", "-2%", "-5%"],
      rotate: [0, 0, -2.2, -5.5],
      scale: [1, 1, 0.96, 0.88],
      opacity: [1, 1, 0.95, 0.25],
    },
    "from-right": {
      points: [0.03, 0.27, 0.73, 0.97],
      x: ["36%", "0%", "0%", "-24%"],
      y: ["7%", "0%", "0%", "-5%"],
      rotate: [7.5, 0, 0, -5],
      scale: [0.82, 1, 1, 0.88],
      opacity: [0.15, 1, 1, 0.25],
    },
    "from-left": {
      points: [0.03, 0.27, 0.73, 0.97],
      x: ["-36%", "0%", "0%", "24%"],
      y: ["7%", "0%", "0%", "-5%"],
      rotate: [-7.5, 0, 0, 5],
      scale: [0.82, 1, 1, 0.88],
      opacity: [0.15, 1, 1, 0.25],
    },
    "from-slant-right": {
      points: [0.03, 0.27, 0.73, 0.97],
      x: ["32%", "0%", "0%", "-26%"],
      y: ["12%", "0%", "0%", "-6%"],
      rotate: [8.2, 0, 0, -5.5],
      scale: [0.8, 1, 1, 0.88],
      opacity: [0.15, 1, 1, 0.25],
    },
    "from-slant-left": {
      // Panel 5 Hero Finale: sweeps in dramatically from left-slant and stays proudly locked!
      points: [0.04, 0.36, 0.85, 1],
      x: ["-32%", "0%", "0%", "0%"],
      y: ["9%", "0%", "0%", "0%"],
      rotate: [-6.8, 0, 0, 0],
      scale: [0.84, 1, 1, 1],
      opacity: [0.2, 1, 1, 1],
    },
  };

  const cfg = slideConfigs[slideDirection];
  const boardX = useTransform(smoothScroll, cfg.points, cfg.x);
  const boardY = useTransform(smoothScroll, cfg.points, cfg.y);
  const boardRotate = useTransform(smoothScroll, cfg.points, cfg.rotate);
  const boardScale = useTransform(smoothScroll, cfg.points, cfg.scale);
  const boardOpacity = useTransform(smoothScroll, cfg.points, cfg.opacity);

  // Scroll-linked artwork parallax & zoom inside the pinned board
  const parallaxY = useTransform(smoothScroll, [0.15, 0.85], ["-6%", "6%"]);
  const parallaxScale = useTransform(
    smoothScroll,
    [0.15, 0.5, 0.85],
    [1.02, 1.09, 1.02]
  );

  // Scrubbed story beat entrances for the narrator caption and badge stack
  const captionX = useTransform(
    smoothScroll,
    panelNumber === 1 ? [0, 0.15] : [0.18, 0.34],
    panelNumber === 1 ? [0, 0] : [-70, 0]
  );
  const captionOpacity = useTransform(
    smoothScroll,
    panelNumber === 1 ? [0, 0.1] : [0.18, 0.3],
    panelNumber === 1 ? [1, 1] : [0, 1]
  );

  const badgeY = useTransform(
    smoothScroll,
    panelNumber === 1 ? [0, 0.2, 0.85] : [0.22, 0.38, 0.82],
    panelNumber === 1 ? [0, 0, -40] : [80, 0, -44]
  );
  const badgeScale = useTransform(
    smoothScroll,
    panelNumber === 1 ? [0, 0.1] : [0.22, 0.38],
    panelNumber === 1 ? [1, 1] : [0.76, 1]
  );
  const badgeOpacity = useTransform(
    smoothScroll,
    panelNumber === 1 ? [0, 0.1] : [0.22, 0.34],
    panelNumber === 1 ? [1, 1] : [0, 1]
  );

  // Panel 5: Interactive 3D mouse-tilt parallax (±3deg rotateX/rotateY)
  const rawTiltX = useMotionValue(0);
  const rawTiltY = useMotionValue(0);
  const tiltX = useSpring(rawTiltX, { stiffness: 180, damping: 22 });
  const tiltY = useSpring(rawTiltY, { stiffness: 180, damping: 22 });

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (reaction !== "finale" || prefersReducedMotion) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      rawTiltY.set(px * 6); // ±3deg
      rawTiltX.set(-py * 6); // ±3deg
    },
    [reaction, prefersReducedMotion, rawTiltX, rawTiltY]
  );

  const handleMouseLeave = useCallback(() => {
    if (reaction !== "finale") return;
    rawTiltX.set(0);
    rawTiltY.set(0);
  }, [reaction, rawTiltX, rawTiltY]);

  // Character reaction micro-animations driven cleanly by isInView
  const getReactionMotion = () => {
    if (prefersReducedMotion) {
      return { animate: {}, transition: { duration: 0 } };
    }

    switch (reaction) {
      case "slump":
        return {
          animate: {
            y: [0, 6, 0],
            opacity: [0.92, 1, 0.88, 1],
          },
          transition: {
            y: { duration: 3.5, repeat: Infinity, ease: "easeInOut" as const },
            opacity: {
              duration: 4.2,
              repeat: Infinity,
              ease: "easeInOut" as const,
            },
          },
        };

      case "surprise":
        return {
          animate: isInView
            ? {
                scale: [1.0, 1.09, 1.04],
                rotate: [0, -1.2, 0.8, 0],
              }
            : { scale: 1.0, rotate: 0 },
          transition: {
            duration: 0.42,
            ease: [0.22, 1, 0.36, 1] as const,
          },
        };

      case "impact":
        return {
          animate: isInView
            ? {
                x: [0, -10, 10, -6, 6, 0],
                y: [0, 4, -4, 0],
              }
            : { x: 0, y: 0 },
          transition: {
            duration: 0.45,
            ease: "easeOut" as const,
          },
        };

      case "electrified":
        return {
          animate: isInView
            ? {
                scale: [1.0, 1.12, 1.05],
              }
            : { scale: 1.0 },
          transition: {
            duration: 0.5,
            ease: [0.22, 1, 0.36, 1] as const,
          },
        };

      case "finale":
      default:
        return { animate: {}, transition: { duration: 0 } };
    }
  };

  const reactionMotion = getReactionMotion();
  const isVideo = isVideoSource(mediaSrc, mediaType);
  const mediaClassName =
    "h-full w-full object-cover select-none will-change-transform";

  // Runway height: Panels 1-4 get 190vh so you literally scrub the comic beat while pinned; Panel 5 gets 135vh to settle cleanly at page end
  const runwayHeightClass =
    reaction === "finale" ? "h-[135vh]" : "h-[190vh]";

  return (
    <section
      ref={trackRef}
      id={id}
      className={`relative w-full bg-[#F4F4F5] comic-halftone ${runwayHeightClass}`}
    >
      {/* Sticky Full-Viewport Scrollytelling Stage */}
      <div
        ref={stageRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className="sticky top-0 flex h-screen min-h-[640px] w-full items-center justify-center overflow-hidden px-3 pb-4 pt-20 sm:px-6 sm:pb-6 sm:pt-22 md:px-10 md:pb-8 md:pt-24"
        style={reaction === "finale" ? { perspective: "1200px" } : undefined}
      >
        {/* Dynamic diagonal comic-gutter accent ribbon behind the sliding board */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 h-36 -translate-y-1/2 -skew-y-3 border-y-4 border-[#121214]/20 opacity-45"
          style={{ backgroundColor: accentColor }}
        />

        {/* Sliding & Slanted Comic Book Panel Board */}
        <motion.div
          style={
            prefersReducedMotion
              ? undefined
              : {
                  x: boardX,
                  y: boardY,
                  rotate: boardRotate,
                  scale: boardScale,
                  opacity: boardOpacity,
                }
          }
          className="relative h-full w-full max-w-[1440px] overflow-hidden border-4 border-[#121214] bg-[#121214] shadow-[10px_10px_0px_#121214] will-change-transform"
        >
          {/* Layer 1: Scroll-linked artwork parallax & zoom */}
          <motion.div
            className="absolute inset-0 h-full w-full will-change-transform"
            style={
              prefersReducedMotion
                ? undefined
                : {
                    y: parallaxY,
                    scale: parallaxScale,
                    ...(reaction === "finale"
                      ? {
                          rotateX: tiltX,
                          rotateY: tiltY,
                          transformStyle: "preserve-3d" as const,
                        }
                      : {}),
                  }
            }
          >
            {/* Layer 2: Character reaction micro-animation wrapper */}
            <motion.div
              className="h-full w-full will-change-transform"
              animate={reactionMotion.animate}
              transition={reactionMotion.transition}
            >
              {/* Layer 3: Artwork with clean overscan framing (supports seamless PNG <-> MP4 swap) */}
              <div
                className="h-full w-full"
                style={{
                  transform: `scale(${overscanScale})`,
                  transformOrigin:
                    reaction === "finale" ? "24% 50%" : "center center",
                }}
              >
                {isVideo ? (
                  <video
                    src={mediaSrc}
                    poster={posterSrc}
                    autoPlay
                    loop
                    muted
                    playsInline
                    aria-label={alt}
                    className={mediaClassName}
                    style={{ objectPosition }}
                  />
                ) : (
                  <img
                    src={mediaSrc}
                    alt={alt}
                    fetchPriority={priority ? "high" : undefined}
                    decoding="async"
                    className={mediaClassName}
                    style={{ objectPosition }}
                  />
                )}
              </div>
            </motion.div>
          </motion.div>

          {/* Subtle bottom ink gradient for crisp sticker contrast */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-44 bg-gradient-to-t from-[#121214]/60 via-[#121214]/15 to-transparent"
          />

          {/* Crisp neon comic-panel color trim inside bottom edge of board */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-2 border-t-[3px] border-[#121214]"
            style={{ backgroundColor: accentColor }}
          />

          {/* Editorial Comic Narrator Caption Box (top-left, advances visual storytelling cleanly) */}
          {narratorCaption && (
            <motion.div
              style={
                prefersReducedMotion
                  ? undefined
                  : { x: captionX, opacity: captionOpacity }
              }
              className="pointer-events-none absolute left-4 top-4 z-30 max-w-[72%] sm:left-7 sm:top-6 sm:max-w-md will-change-transform"
            >
              <div
                className="comic-border comic-shadow-sm comic-halftone px-3.5 py-1.5 text-[#121214] sm:px-4 sm:py-2"
                style={{ backgroundColor: narratorAccent }}
              >
                <span className="font-comic-display block text-[11px] leading-tight tracking-wider sm:text-xs">
                  {narratorCaption}
                </span>
              </div>
            </motion.div>
          )}

          {/* Panel Index Stamp (authentic comic-issue corner box) */}
          {reaction !== "electrified" && reaction !== "finale" && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-4 top-4 z-20 hidden sm:block sm:right-6 sm:top-6"
            >
              <div
                className="comic-border comic-shadow-sm px-2.5 py-0.5 text-[#121214]"
                style={{ backgroundColor: accentColor }}
              >
                <span className="font-comic-display text-xs tracking-widest">
                  PANEL 0{panelNumber}
                </span>
              </div>
            </div>
          )}

          {/* Reaction-specific pointer-events-none SVG / Flash / Aura overlays */}
          {reaction === "slump" && (
            <SlumpAtmosphereOverlay
              scrollProgress={smoothScroll}
              prefersReducedMotion={prefersReducedMotion}
            />
          )}
          {reaction === "surprise" && (
            <SurpriseStarburstOverlay
              scrollProgress={smoothScroll}
              isInView={isInView}
              prefersReducedMotion={prefersReducedMotion}
            />
          )}
          {reaction === "impact" && (
            <ImpactFlashOverlay
              isInView={isInView}
              scrollProgress={smoothScroll}
              prefersReducedMotion={prefersReducedMotion}
            />
          )}
          {reaction === "electrified" && (
            <ElectrifiedOverlay
              scrollProgress={smoothScroll}
              prefersReducedMotion={prefersReducedMotion}
            />
          )}
          {reaction === "finale" && (
            <FinaleSparkleBadges
              scrollProgress={smoothScroll}
              prefersReducedMotion={prefersReducedMotion}
            />
          )}

          {/* Primary Badge + Sub-Copy Comic Sticker Stack (scrubbed cleanly on scroll) */}
          {badgeText && (
            <motion.div
              style={
                prefersReducedMotion
                  ? undefined
                  : { y: badgeY, scale: badgeScale, opacity: badgeOpacity }
              }
              className="absolute bottom-7 left-4 z-30 flex max-w-[90%] flex-col items-start gap-2.5 sm:bottom-10 sm:left-8 sm:max-w-lg sm:gap-3 will-change-transform"
            >
              <ComicSticker
                bgColor={badgeColor}
                textColor={badgeTextColor}
                baseRotate={badgeAngle}
                className="px-5 py-2.5 sm:px-7 sm:py-3.5"
              >
                <h2 className="font-comic-title text-3xl leading-none tracking-wide sm:text-5xl">
                  {badgeText}
                </h2>
              </ComicSticker>

              {subCopy && (
                <ComicSticker
                  bgColor={subCopyColor}
                  textColor="#121214"
                  baseRotate={badgeAngle > 0 ? -1.5 : 1.5}
                  className="px-4 py-2 sm:px-5 sm:py-2.5"
                >
                  <p className="font-comic-body text-base font-bold leading-snug sm:text-lg">
                    {subCopy}
                  </p>
                </ComicSticker>
              )}
            </motion.div>
          )}

          {/* Panel 3: Scroll-scrubbed exploding ingredient pills fanning diagonally from the can */}
          {ingredientPills && ingredientPills.length > 0 && (
            <div className="absolute bottom-7 right-4 z-30 flex max-w-[92%] flex-wrap justify-end gap-2.5 sm:bottom-10 sm:right-8 sm:max-w-md md:gap-3.5">
              {ingredientPills.map((pill, idx) => (
                <ScrubbedIngredientPill
                  key={pill.label}
                  pill={pill}
                  index={idx}
                  scrollProgress={smoothScroll}
                  prefersReducedMotion={prefersReducedMotion}
                />
              ))}
            </div>
          )}

          {/* Story-pull next-beat cue at bottom-right */}
          {nextBeatCue && (
            <motion.a
              href={`#${nextBeatCue.targetId}`}
              animate={prefersReducedMotion ? undefined : { y: [0, 6, 0] }}
              transition={{
                duration: 1.6,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              style={{ backgroundColor: nextBeatCue.bgColor }}
              className="comic-btn absolute bottom-7 right-4 z-30 hidden items-center gap-2 px-4 py-2 text-[#121214] sm:bottom-10 sm:right-8 md:inline-flex"
            >
              <span className="font-comic-display text-xs tracking-wider sm:text-sm">
                {nextBeatCue.label}
              </span>
            </motion.a>
          )}

          {/* Custom foreground content slot (Panel 5 Launch Order Card) */}
          {children}
        </motion.div>
      </div>
    </section>
  );
}
