"use client";

import React, { useRef, useState, useCallback, useEffect } from "react";
import {
  motion,
  useScroll,
  useSpring,
  AnimatePresence,
  MotionConfig,
  useReducedMotion,
} from "framer-motion";
import ComicPanel, {
  ComicBoltIcon,
  type IngredientPill,
  type PanelReactionType,
} from "@/components/ComicPanel";
import { comicSound } from "@/lib/comicSoundEngine";

interface PackOption {
  id: "6-pack" | "12-pack" | "24-pack";
  label: string;
  cans: number;
  price: number;
  tag?: string;
}

interface FlavorConfig {
  id: string;
  name: string;
  accentBg: string;
  /** Bubble explosion & flying-to-cart bubble palette driven by active flavor */
  bubbleColors: string[];
}

const ACTIVE_FLAVOR: FlavorConfig = {
  id: "citrus-ginger",
  name: "Citrus Ginger",
  accentBg: "#FF6B00",
  bubbleColors: ["#FF6B00", "#FF851B", "#FACC15", "#A3E635"],
};

const PACK_OPTIONS: PackOption[] = [
  { id: "6-pack", label: "6-Pack", cans: 6, price: 18 },
  { id: "12-pack", label: "12-Pack", cans: 12, price: 32, tag: "POPULAR" },
  { id: "24-pack", label: "24-Pack", cans: 24, price: 58, tag: "BEST VALUE" },
];

const STORY_CHAPTERS = [
  { num: 1, id: "panel-1", label: "01 CRASH", color: "#94A3B8" },
  { num: 2, id: "panel-2", label: "02 SPARK", color: "#A3E635" },
  { num: 3, id: "panel-3", label: "03 CRACK", color: "#FF6B00" },
  { num: 4, id: "panel-4", label: "04 SURGE", color: "#FACC15" },
  { num: 5, id: "panel-5", label: "05 ZEST!", color: "#FF6B00" },
];

const PANEL_3_PILLS: IngredientPill[] = [
  {
    label: "Real Orange",
    bgColor: "#FF6B00",
    textColor: "#121214",
    angle: -3,
    burstFrom: { x: -240, y: -150 },
  },
  {
    label: "Fresh Lime",
    bgColor: "#A3E635",
    textColor: "#121214",
    angle: 2.5,
    burstFrom: { x: -190, y: -200 },
  },
  {
    label: "Crushed Ginger",
    bgColor: "#FACC15",
    textColor: "#121214",
    angle: -2,
    burstFrom: { x: -260, y: -90 },
  },
  {
    label: "Zero Crash",
    bgColor: "#F4F4F5",
    textColor: "#121214",
    angle: 3,
    burstFrom: { x: -170, y: -120 },
  },
];

interface BurstBubble {
  id: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  size: number;
  color: string;
}

interface FlyingBubble {
  id: string;
  startX: number;
  startY: number;
  midX: number;
  midY: number;
  endX: number;
  endY: number;
  size: number;
  color: string;
  delay: number;
}

interface CartPopEvent {
  id: number;
  color: string;
}

export default function ZestPopLaunchPage() {
  const prefersReducedMotion = useReducedMotion();

  // Top scroll progress bar tied directly to page scroll
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 30,
    restDelta: 0.001,
  });

  // Live comic story beat tracker (1..5)
  const [activePanel, setActivePanel] = useState(1);

  // Order card + live navbar cart state
  const [selectedPackId, setSelectedPackId] =
    useState<PackOption["id"]>("12-pack");
  const [cartCount, setCartCount] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastAnnouncement, setToastAnnouncement] = useState("");
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Scroll-triggered Web Audio SFX state (unlocks gracefully on first user gesture)
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [audioUnlocked, setAudioUnlocked] = useState(false);

  // Flying & exploding flavor bubbles refs + state
  const cartBadgeRef = useRef<HTMLButtonElement>(null);
  const orderBtnRef = useRef<HTMLButtonElement>(null);
  const [burstBubbles, setBurstBubbles] = useState<BurstBubble[]>([]);
  const [flyingBubbles, setFlyingBubbles] = useState<FlyingBubble[]>([]);
  const [cartPopEvents, setCartPopEvents] = useState<CartPopEvent[]>([]);
  const [cartBounceKey, setCartBounceKey] = useState(0);

  const selectedPack =
    PACK_OPTIONS.find((p) => p.id === selectedPackId) ?? PACK_OPTIONS[0];
  const pricePerCan = (selectedPack.price / selectedPack.cans).toFixed(2);

  // Unlock Web Audio Context on first user pointer/keyboard interaction
  useEffect(() => {
    const unlockAudio = () => {
      if (comicSound.unlock()) {
        setAudioUnlocked(true);
      }
    };
    window.addEventListener("pointerdown", unlockAudio, { passive: true });
    window.addEventListener("keydown", unlockAudio, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const handleToggleSfx = useCallback(() => {
    const unlocked = comicSound.unlock();
    if (unlocked) setAudioUnlocked(true);

    setSfxEnabled((prev) => {
      const next = !prev;
      if (next) {
        setTimeout(() => comicSound.playBubblePop(), 20);
      }
      return next;
    });
  }, []);

  const handlePanelActive = useCallback(
    (panelNumber: number, reaction: PanelReactionType) => {
      setActivePanel(panelNumber);
      if (!sfxEnabled) return;
      if (comicSound.isRunning()) {
        comicSound.playPanelReaction(reaction);
      }
    },
    [sfxEnabled]
  );

  const scrollToPanel = useCallback(
    (panelId: string) => {
      const el = document.getElementById(panelId);
      if (!el) return;
      // Scroll slightly into the pinned runway so the sliding panel locks squarely in view
      const rect = el.getBoundingClientRect();
      const targetTop =
        window.scrollY +
        rect.top +
        (panelId === "panel-1" ? 0 : Math.min(260, window.innerHeight * 0.3));
      window.scrollTo({
        top: targetTop,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    },
    [prefersReducedMotion]
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(null);
  }, []);

  const handleOrderClick = useCallback(() => {
    if (comicSound.unlock()) {
      setAudioUnlocked(true);
    }
    if (sfxEnabled) {
      comicSound.playBubblePop();
    }

    const nowId = Date.now();
    const colors = ACTIVE_FLAVOR.bubbleColors;

    const btnRect = orderBtnRef.current?.getBoundingClientRect();
    const cartRect = cartBadgeRef.current?.getBoundingClientRect();

    if (btnRect && !prefersReducedMotion) {
      const originX = btnRect.left + btnRect.width / 2;
      const originY = btnRect.top + btnRect.height / 2;

      // 16 radial exploding fizzy bubbles around the button click
      const newBurst: BurstBubble[] = Array.from({ length: 16 }, (_, i) => {
        const angle = (i / 16) * Math.PI * 2 + (Math.random() * 0.35 - 0.175);
        const radius = 62 + Math.random() * 74;
        return {
          id: `burst-${nowId}-${i}`,
          x: originX + (Math.random() * 68 - 34),
          y: originY + (Math.random() * 18 - 9),
          dx: Math.cos(angle) * radius,
          dy: Math.sin(angle) * radius,
          size: 13 + Math.round(Math.random() * 14),
          color: colors[i % colors.length],
        };
      });

      setBurstBubbles((prev) => [...prev, ...newBurst]);
      setTimeout(() => {
        setBurstBubbles((prev) =>
          prev.filter((b) => !b.id.startsWith(`burst-${nowId}-`))
        );
      }, 650);

      // 8 flavor bubbles launching upward directly into the fixed navbar cart badge
      if (cartRect) {
        const targetX = cartRect.left + cartRect.width / 2;
        const targetY = cartRect.top + cartRect.height / 2;

        const newFlying: FlyingBubble[] = Array.from({ length: 8 }, (_, i) => {
          const spreadX = (i - 3.5) * 26;
          const arcBow = (i % 2 === 0 ? -1 : 1) * (42 + i * 14);
          return {
            id: `fly-${nowId}-${i}`,
            startX: originX + spreadX,
            startY: originY,
            midX: (originX + targetX) / 2 + arcBow,
            midY:
              Math.min(originY, targetY) + Math.abs(originY - targetY) * 0.32,
            endX: targetX,
            endY: targetY,
            size: 14 + (i % 3) * 5,
            color: colors[i % colors.length],
            delay: i * 0.038,
          };
        });

        setFlyingBubbles((prev) => [...prev, ...newFlying]);
        setTimeout(() => {
          setFlyingBubbles((prev) =>
            prev.filter((b) => !b.id.startsWith(`fly-${nowId}-`))
          );
        }, 900);
      }
    }

    // Increment cart + trigger "+1" comic pop when bubbles arrive at navbar cart badge
    const arrivalDelayMs = prefersReducedMotion ? 0 : 480;
    setTimeout(() => {
      setCartCount((c) => c + 1);
      setCartBounceKey((k) => k + 1);
      setCartPopEvents((prev) => [
        ...prev,
        { id: nowId, color: ACTIVE_FLAVOR.accentBg },
      ]);

      if (sfxEnabled && comicSound.isRunning()) {
        comicSound.playCartDing();
      }

      setTimeout(() => {
        setCartPopEvents((prev) => prev.filter((e) => e.id !== nowId));
      }, 950);
    }, arrivalDelayMs);

    const msg = `ADDED! ${selectedPack.label} (${ACTIVE_FLAVOR.name}) — $${selectedPack.price}`;
    setToastMessage(msg);
    setToastAnnouncement(
      `Added 1 ${selectedPack.label} of ZESTPOP ${ACTIVE_FLAVOR.name} to cart.`
    );

    if (
      typeof document !== "undefined" &&
      "ariaNotify" in document &&
      typeof (document as unknown as { ariaNotify?: (m: string) => void })
        .ariaNotify === "function"
    ) {
      (document as unknown as { ariaNotify: (m: string) => void }).ariaNotify(
        `Added ${selectedPack.label} of ZESTPOP to cart.`
      );
    }

    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3400);
  }, [prefersReducedMotion, selectedPack, sfxEnabled]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen w-full bg-[#F4F4F5]">
        {/* Fixed Top Scroll Progress Bar (Neon Orange -> Sunlit Yellow -> Electric Lime) */}
        <div
          aria-hidden="true"
          className="fixed inset-x-0 top-0 z-50 h-2.5 bg-[#121214]"
        >
          <motion.div
            className="h-full w-full origin-left border-b-2 border-[#121214]"
            style={{
              scaleX: prefersReducedMotion ? scrollYProgress : smoothProgress,
              background:
                "linear-gradient(90deg, #FF6B00 0%, #FACC15 52%, #A3E635 100%)",
            }}
          />
        </div>

        {/* Fixed Minimal Neo-Brutalist Navbar */}
        <header className="fixed inset-x-0 top-2.5 z-40 w-full border-b-4 border-[#121214] bg-[#F4F4F5]/95 comic-halftone backdrop-blur-[2px]">
          <nav
            aria-label="Primary"
            className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8"
          >
            {/* Left: ZESTPOP Comic Logo Badge */}
            <button
              type="button"
              onClick={() => scrollToPanel("panel-1")}
              className="group inline-flex items-center gap-1.5 comic-border comic-shadow-sm -rotate-2 bg-[#FF6B00] px-3 py-1 text-[#121214] transition-transform duration-150 hover:rotate-0 hover:-translate-y-0.5 sm:px-3.5"
            >
              <span className="font-comic-title text-2xl leading-none tracking-wider text-[#F4F4F5] [text-shadow:2px_2px_0px_#121214] sm:text-3xl">
                ZESTPOP
              </span>
              <ComicBoltIcon className="h-5 w-5" />
            </button>

            {/* Center: 5-Beat Visual Story Chapter Strip (desktop) */}
            <div
              aria-label="Comic story chapters"
              className="hidden items-center gap-1.5 lg:flex"
            >
              {STORY_CHAPTERS.map((chap) => {
                const isActive = activePanel === chap.num;
                return (
                  <button
                    key={chap.id}
                    type="button"
                    onClick={() => scrollToPanel(chap.id)}
                    aria-current={isActive ? "step" : undefined}
                    style={{
                      backgroundColor: isActive ? chap.color : "#FFFFFF",
                      color:
                        isActive && chap.color === "#FF6B00"
                          ? "#F4F4F5"
                          : "#121214",
                    }}
                    className={`border-2 border-[#121214] px-2.5 py-1 font-comic-display text-[11px] tracking-wider transition-all duration-150 ${
                      isActive
                        ? "-translate-y-0.5 shadow-[3px_3px_0px_#121214]"
                        : "opacity-75 hover:opacity-100"
                    }`}
                  >
                    {chap.label}
                  </button>
                );
              })}
            </div>

            {/* Right: Scroll SFX Toggle + Live Cart Badge + GET 6-PACK CTA */}
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={handleToggleSfx}
                aria-pressed={sfxEnabled}
                aria-label={
                  sfxEnabled
                    ? "Mute scroll comic sound effects"
                    : "Enable scroll comic sound effects"
                }
                className={`comic-btn inline-flex min-h-10 items-center gap-1.5 px-2.5 py-1.5 text-xs font-black uppercase tracking-wide sm:px-3 sm:text-sm ${
                  sfxEnabled
                    ? "bg-[#FACC15] text-[#121214]"
                    : "bg-[#F4F4F5] text-[#121214]"
                }`}
              >
                <span aria-hidden="true" className="text-sm sm:text-base">
                  {sfxEnabled ? "🔊" : "🔇"}
                </span>
                <span className="font-comic-display hidden sm:inline">
                  {sfxEnabled
                    ? audioUnlocked
                      ? "SFX ON"
                      : "SFX"
                    : "MUTED"}
                </span>
              </button>

              {/* Live Cart Badge — target for flying flavor bubbles & +1 comic pop */}
              <div className="relative">
                <motion.button
                  ref={cartBadgeRef}
                  type="button"
                  onClick={() => scrollToPanel("panel-5")}
                  aria-label={`Cart: ${cartCount} launch pack${cartCount === 1 ? "" : "s"} added. Jump to order card.`}
                  key={`cart-bounce-${cartBounceKey}`}
                  animate={
                    cartBounceKey > 0 && !prefersReducedMotion
                      ? {
                          scale: [1, 1.32, 0.92, 1.08, 1],
                          rotate: [0, -8, 6, -3, 0],
                        }
                      : undefined
                  }
                  transition={{ duration: 0.42, ease: "easeOut" }}
                  className="comic-btn relative inline-flex min-h-10 items-center gap-1.5 bg-[#F4F4F5] px-2.5 py-1.5 text-[#121214] sm:px-3"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-5 w-5 shrink-0 fill-none stroke-[#121214]"
                    strokeWidth="2.6"
                    strokeLinecap="square"
                    strokeLinejoin="miter"
                  >
                    <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.6a1 1 0 0 0 1-.8L21 7H6.2" />
                    <circle cx="9.5" cy="20" r="1.5" fill="#121214" />
                    <circle cx="17.5" cy="20" r="1.5" fill="#121214" />
                  </svg>
                  <span
                    className="font-comic-display min-w-[1.45rem] rounded-none border-2 border-[#121214] px-1.5 py-0.5 text-center text-xs leading-none"
                    style={{
                      backgroundColor:
                        cartCount > 0 ? ACTIVE_FLAVOR.accentBg : "#94A3B8",
                      color: cartCount > 0 ? "#F4F4F5" : "#121214",
                    }}
                  >
                    {cartCount}
                  </span>
                </motion.button>

                {/* "+1" Flavor Bubble Pop Overlay directly above Cart Badge */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-visible"
                >
                  <AnimatePresence>
                    {cartPopEvents.map((ev) => (
                      <React.Fragment key={ev.id}>
                        <motion.span
                          initial={{ opacity: 0, y: 8, scale: 0.4, rotate: -14 }}
                          animate={{
                            opacity: [0, 1, 1, 0],
                            y: [8, -28, -42, -54],
                            scale: [0.4, 1.35, 1.1, 0.9],
                            rotate: [-14, 8, -4, 4],
                          }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.85, ease: "easeOut" }}
                          style={{ backgroundColor: ev.color }}
                          className="comic-border comic-shadow-sm font-comic-title absolute -top-2 right-0 z-50 px-2 py-0.5 text-lg leading-none text-[#F4F4F5] [text-shadow:1.5px_1.5px_0px_#121214]"
                        >
                          +1
                        </motion.span>

                        {!prefersReducedMotion &&
                          ACTIVE_FLAVOR.bubbleColors.map((color, bIdx) => {
                            const angle = (bIdx / 4) * Math.PI * 2 + 0.5;
                            return (
                              <motion.span
                                key={`${ev.id}-mini-${bIdx}`}
                                initial={{
                                  opacity: 1,
                                  x: 0,
                                  y: 0,
                                  scale: 0.3,
                                }}
                                animate={{
                                  opacity: [1, 1, 0],
                                  x: Math.cos(angle) * 34,
                                  y: Math.sin(angle) * 28,
                                  scale: [0.3, 1.15, 0.2],
                                }}
                                transition={{ duration: 0.45, ease: "easeOut" }}
                                style={{ backgroundColor: color }}
                                className="absolute left-1/2 top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#121214]"
                              />
                            );
                          })}
                      </React.Fragment>
                    ))}
                  </AnimatePresence>
                </div>
              </div>

              {/* Neo-brutalist GET 6-PACK CTA Button (smooth scrolls to Panel 5) */}
              <button
                type="button"
                onClick={() => scrollToPanel("panel-5")}
                className="comic-btn font-comic-display min-h-10 bg-[#A3E635] px-3 py-2 text-xs text-[#121214] sm:px-4 sm:text-sm"
              >
                GET 6-PACK
              </button>
            </div>
          </nav>
        </header>

        {/* Global Fixed Portal Layer for Exploding & Flying Flavor Bubbles */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
        >
          {burstBubbles.map((bubble) => (
            <motion.span
              key={bubble.id}
              initial={{
                x: bubble.x,
                y: bubble.y,
                scale: 0.2,
                opacity: 1,
              }}
              animate={{
                x: bubble.x + bubble.dx,
                y: bubble.y + bubble.dy,
                scale: [0.2, 1.25, 0.85, 0],
                opacity: [1, 1, 0.9, 0],
              }}
              transition={{ duration: 0.56, ease: [0.16, 1, 0.3, 1] }}
              style={{
                width: bubble.size,
                height: bubble.size,
                backgroundColor: bubble.color,
              }}
              className="absolute -left-2 -top-2 rounded-full border-[2.5px] border-[#121214] shadow-[2px_2px_0px_#121214]"
            >
              <span className="absolute left-[22%] top-[18%] h-[28%] w-[28%] rounded-full bg-white/90" />
            </motion.span>
          ))}

          {flyingBubbles.map((bubble) => (
            <motion.span
              key={bubble.id}
              initial={{
                x: bubble.startX,
                y: bubble.startY,
                scale: 0.5,
                opacity: 0.95,
              }}
              animate={{
                x: [bubble.startX, bubble.midX, bubble.endX],
                y: [bubble.startY, bubble.midY, bubble.endY],
                scale: [0.5, 1.3, 0.55],
                opacity: [0.95, 1, 0.25],
              }}
              transition={{
                duration: 0.52,
                delay: bubble.delay,
                ease: [0.22, 1, 0.36, 1],
              }}
              style={{
                width: bubble.size,
                height: bubble.size,
                backgroundColor: bubble.color,
              }}
              className="absolute -left-2 -top-2 rounded-full border-[2.5px] border-[#121214] shadow-[2px_2px_0px_#121214]"
            >
              <span className="absolute left-[22%] top-[18%] h-[30%] w-[30%] rounded-full bg-white/95" />
            </motion.span>
          ))}
        </div>

        {/* Main 5-Panel Pinned Motion-Comic Story */}
        <main id="main-comic" className="relative w-full">
          <h1 className="sr-only">
            ZESTPOP — All-Natural Sparkling Citrus and Ginger Craft Soda Launch
            Comic
          </h1>

          {/* PANEL 1: The Slump */}
          <ComicPanel
            id="panel-1"
            panelNumber={1}
            mediaSrc="/panel-1.png"
            alt="Comic panel 1: Exhausted Kai slumped over a cluttered desk surrounded by glowing computer monitors with a dark speech bubble reading EXHAUSTED."
            reaction="slump"
            accentColor="#94A3B8"
            slideDirection="splash"
            narratorCaption="3:04 PM • 47 OPEN TABS • ZERO BATTERY LEFT"
            narratorAccent="#94A3B8"
            badgeText="The 3PM Crash"
            badgeColor="#94A3B8"
            badgeTextColor="#121214"
            badgeAngle={-2}
            subCopy="Drained screens. Zero focus."
            subCopyColor="#F4F4F5"
            nextBeatCue={{
              label: "SCROLL — SOMETHING'S GLOWING ↓",
              targetId: "panel-2",
              bgColor: "#A3E635",
            }}
            overscanScale={1.16}
            objectPosition="50% 48%"
            priority
            onActiveChange={handlePanelActive}
          />

          {/* PANEL 2: The Discovery (Slides in from Right with Comic Slant) */}
          <ComicPanel
            id="panel-2"
            panelNumber={2}
            mediaSrc="/panel-2.png"
            alt="Comic panel 2: Kai reaching curiously toward a brightly glowing orange and lime ZESTPOP craft soda can on his desk."
            reaction="surprise"
            accentColor="#A3E635"
            slideDirection="from-right"
            narratorCaption="WAIT A SECOND... WHAT'S GLOWING ON THE DESK?"
            narratorAccent="#A3E635"
            badgeText="Wait... What's That?"
            badgeColor="#A3E635"
            badgeTextColor="#121214"
            badgeAngle={1.5}
            subCopy="All-natural citrus meets real ginger."
            subCopyColor="#F4F4F5"
            nextBeatCue={{
              label: "CRACK IT OPEN ↓",
              targetId: "panel-3",
              bgColor: "#FF6B00",
            }}
            overscanScale={1.16}
            objectPosition="55% 48%"
            onActiveChange={handlePanelActive}
          />

          {/* PANEL 3: The Crack & Pour (Slams in from Left + Scrubbed Ingredient Burst) */}
          <ComicPanel
            id="panel-3"
            panelNumber={3}
            mediaSrc="/panel-3.png"
            alt="Comic panel 3: Extreme close-up of a hand cracking open a ZESTPOP can as orange slices, fresh lime, crushed ginger, mint leaves, and ice cubes explode out with CRACK and FZZZZ lettering."
            reaction="impact"
            accentColor="#FF6B00"
            slideDirection="from-left"
            narratorCaption="COLD-PRESSED CITRUS • REAL CRUSHED GINGER • ICE-COLD FIZZ"
            narratorAccent="#FACC15"
            badgeText="100% Real Citrus"
            badgeColor="#FF6B00"
            badgeTextColor="#F4F4F5"
            badgeAngle={-2}
            overscanScale={1.16}
            objectPosition="50% 50%"
            ingredientPills={PANEL_3_PILLS}
            onActiveChange={handlePanelActive}
          />

          {/* PANEL 4: The Transformation (Surges in Diagonally from Bottom-Right) */}
          <ComicPanel
            id="panel-4"
            panelNumber={4}
            mediaSrc="/panel-4.png"
            alt="Comic panel 4: Kai drinking ZESTPOP as an electric orange and lime citrus shockwave erupts around him with GULP, WHOOSH, and BOOM comic lettering."
            reaction="electrified"
            accentColor="#FACC15"
            slideDirection="from-slant-right"
            narratorCaption="ONE SIP. INSTANT CITRUS-GINGER REBOOT."
            narratorAccent="#FACC15"
            badgeText="First Sip Energy"
            badgeColor="#FACC15"
            badgeTextColor="#121214"
            badgeAngle={2}
            subCopy="No artificial junk. Pure spark."
            subCopyColor="#F4F4F5"
            nextBeatCue={{
              label: "TO THE ROOFTOP ↓",
              targetId: "panel-5",
              bgColor: "#A3E635",
            }}
            overscanScale={1.16}
            objectPosition="48% 45%"
            onActiveChange={handlePanelActive}
          />

          {/* PANEL 5: Triumphant Rooftop Hero Finale + Launch Pack Order Card */}
          <ComicPanel
            id="panel-5"
            panelNumber={5}
            mediaSrc="/panel-5.png"
            alt="Comic panel 5: Triumphant Kai on a sunlit city rooftop holding a glowing ZESTPOP can skyward with floating citrus slices and ZEST comic burst."
            reaction="finale"
            accentColor="#FF6B00"
            slideDirection="from-slant-left"
            overscanScale={1.08}
            objectPosition="24% 45%"
            onActiveChange={handlePanelActive}
          >
            {/* Keep Kai clearly visible on the left; render Launch Pack Order Card on open right side */}
            <div className="relative z-30 mx-auto flex h-full w-full max-w-7xl items-end justify-center px-4 pb-6 pt-6 sm:px-6 lg:items-center lg:justify-end lg:px-8 lg:pb-0">
              <motion.div
                animate={prefersReducedMotion ? undefined : { y: [0, -5, 0] }}
                transition={{
                  duration: 3,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="w-full max-w-md comic-border-4 comic-shadow-lg comic-halftone bg-[#F4F4F5] p-5 text-[#121214] sm:p-7"
              >
                {/* Top zine strip: Launch Drop + Active Flavor Pill */}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="comic-border comic-shadow-sm -rotate-1 bg-[#A3E635] px-2.5 py-1 font-comic-display text-xs tracking-wider text-[#121214]">
                    ISSUE #01 LAUNCH DROP
                  </span>
                  <span
                    className="comic-border bg-[#FF6B00] px-2.5 py-1 font-comic-display text-xs tracking-wider text-[#F4F4F5]"
                    title="Active flavor — bubble burst matches this flavor"
                  >
                    🍊 {ACTIVE_FLAVOR.name}
                  </span>
                </div>

                {/* Order Card Headline */}
                <h2 className="font-comic-title text-4xl leading-none tracking-wider text-[#121214] sm:text-5xl">
                  UNLEASH THE ZEST
                </h2>
                <p className="mt-1.5 font-comic-body text-base font-bold text-[#2B303A]">
                  Sparkling real orange, fresh lime &amp; cold-pressed ginger.
                  Zero artificial crash.
                </p>

                {/* Pack Selector Toggle (6-Pack / 12-Pack / 24-Pack) */}
                <div
                  role="radiogroup"
                  aria-label="Choose ZESTPOP launch pack size"
                  className="mt-5 grid grid-cols-3 gap-2.5"
                >
                  {PACK_OPTIONS.map((pack) => {
                    const isSelected = pack.id === selectedPackId;
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => setSelectedPackId(pack.id)}
                        className={`relative flex min-h-16 flex-col items-center justify-center comic-border px-2 py-2.5 transition-all duration-100 ${
                          isSelected
                            ? "bg-[#FACC15] text-[#121214] shadow-[4px_4px_0px_#121214] -translate-y-0.5"
                            : "bg-white text-[#121214] shadow-[2px_2px_0px_#121214] hover:bg-[#F4F4F5]"
                        }`}
                      >
                        {pack.tag && (
                          <span
                            className={`absolute -top-2.5 border-2 border-[#121214] px-1.5 py-0.5 font-comic-display text-[9px] leading-none tracking-wider ${
                              pack.id === "12-pack"
                                ? "bg-[#FF6B00] text-[#F4F4F5]"
                                : "bg-[#A3E635] text-[#121214]"
                            }`}
                          >
                            {pack.tag}
                          </span>
                        )}
                        <span className="font-comic-display text-sm sm:text-base">
                          {pack.label}
                        </span>
                        <span className="mt-0.5 font-comic-body text-xs font-bold text-[#2B303A]">
                          ${pack.price}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Live Instant Price Readout */}
                <div className="mt-5 flex items-baseline justify-between border-y-[3px] border-[#121214] bg-white px-3.5 py-3">
                  <div>
                    <span className="block font-comic-display text-xs tracking-wider text-[#2B303A]">
                      TOTAL ({selectedPack.cans} CANS)
                    </span>
                    <span className="font-comic-body text-sm font-bold text-[#2B303A]">
                      ${pricePerCan} / can • Free launch shipping
                    </span>
                  </div>
                  <motion.span
                    key={selectedPack.price}
                    initial={
                      prefersReducedMotion
                        ? { scale: 1 }
                        : { scale: 1.24, rotate: -3 }
                    }
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 420, damping: 16 }}
                    className="font-comic-title text-4xl leading-none text-[#FF6B00] [text-shadow:2px_2px_0px_#121214] sm:text-5xl"
                  >
                    ${selectedPack.price}
                  </motion.span>
                </div>

                {/* Thick-Bordered ORDER LAUNCH PACK CTA Button */}
                <button
                  ref={orderBtnRef}
                  type="button"
                  onClick={handleOrderClick}
                  className="comic-btn mt-5 flex w-full min-h-14 items-center justify-center gap-2 bg-[#FF6B00] px-5 py-3.5 text-[#F4F4F5] hover:bg-[#ff7a1a]"
                >
                  <span className="font-comic-title text-2xl tracking-wider [text-shadow:2px_2px_0px_#121214] sm:text-3xl">
                    ORDER LAUNCH PACK
                  </span>
                  <ComicBoltIcon className="h-6 w-6" />
                </button>
              </motion.div>
            </div>
          </ComicPanel>
        </main>

        {/* Accessible Comic "ADDED! ⚡" Toast Region */}
        <div
          role="region"
          aria-label="Notifications"
          className="pointer-events-none fixed bottom-5 right-5 z-50 flex flex-col items-end gap-2"
        >
          <div className="sr-only" aria-live="polite" aria-atomic="true">
            {toastAnnouncement}
          </div>

          <AnimatePresence>
            {toastMessage && (
              <motion.div
                initial={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 0, y: 24, scale: 0.82, rotate: -4 }
                }
                animate={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 1, y: 0, scale: 1, rotate: -1.5 }
                }
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: 16, scale: 0.88 }
                }
                transition={{ type: "spring", stiffness: 420, damping: 18 }}
                className="pointer-events-auto flex items-center gap-2.5 comic-border-4 comic-shadow comic-halftone bg-[#A3E635] px-4 py-3 text-[#121214]"
              >
                <ComicBoltIcon className="h-6 w-6" />
                <span className="font-comic-title text-xl tracking-wide sm:text-2xl">
                  {toastMessage}
                </span>
                <button
                  type="button"
                  onClick={dismissToast}
                  aria-label="Dismiss notification"
                  className="comic-border bg-[#F4F4F5] px-2 py-0.5 font-comic-display text-xs text-[#121214] hover:bg-[#FACC15]"
                >
                  ✕
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
