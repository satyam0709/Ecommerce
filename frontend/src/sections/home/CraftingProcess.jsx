"use client";
import { motion } from "motion/react";
import { Container } from "@/components/ui/Container";
import { siteConfig } from "@/constants/site";
import { useSiteSettings } from "@/lib/site-settings";

function PlaceOrderIllustration() {
  return (
    <svg
      viewBox="0 0 240 165"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="h-36 w-auto transition-transform duration-300 ease-out group-hover:scale-105"
    >
      {/* Wall gallery frames */}
      <rect x="175" y="24" width="22" height="28" rx="3" fill="#ffffff" stroke="#e3dccd" strokeWidth="1.5" />
      <rect x="180" y="30" width="12" height="16" rx="1.5" fill="#e8ebe2" />
      <rect x="175" y="59" width="22" height="24" rx="3" fill="#ffffff" stroke="#e3dccd" strokeWidth="1.5" />
      <rect x="180" y="65" width="12" height="12" rx="1.5" fill="#efe4d8" />

      {/* Floor shadow */}
      <ellipse cx="122" cy="147" rx="84" ry="7" fill="#d8cbb8" fillOpacity="0.45" />

      {/* Smartphone mockup */}
      <rect x="78" y="16" width="84" height="130" rx="12" fill="#242420" />
      <rect x="83" y="23" width="74" height="116" rx="8" fill="#ffffff" />
      <rect x="108" y="27" width="24" height="3" rx="1.5" fill="#e3dccd" />
      {/* Brand header on phone */}
      <rect x="98" y="36" width="44" height="4" rx="2" fill="#66705a" fillOpacity="0.4" />
      {/* Checkmark circle */}
      <circle cx="120" cy="61" r="14" fill="#e8ebe2" stroke="#a67c52" strokeWidth="2" />
      <path d="M113 61.5L118 66L127 56.5" stroke="#66705a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      {/* Confirmation text bars */}
      <rect x="96" y="83" width="48" height="4" rx="2" fill="#242420" fillOpacity="0.7" />
      <rect x="102" y="91" width="36" height="3.5" rx="1.75" fill="#6b665c" fillOpacity="0.4" />
      {/* CTA pill */}
      <rect x="100" y="106" width="40" height="14" rx="7" fill="#a67c52" />
      <rect x="108" y="111.5" width="24" height="3" rx="1.5" fill="#ffffff" />

      {/* Potted plant on right */}
      <path d="M180 144C178 132 170 116 173 108C176 105 182 120 183 136" fill="#66705a" />
      <path d="M185 144C185 128 184 106 188 102C192 106 190 128 188 144" fill="#57614c" />
      <path d="M189 144C192 132 200 118 197 112C194 110 188 122 187 138" fill="#a67c52" />
      <path d="M174 128H197L193 147H178L174 128Z" fill="#242420" />

      {/* Seated customer on left */}
      {/* Chair */}
      <path d="M40 100V146M40 120H68V146" stroke="#c9bea9" strokeWidth="3" strokeLinecap="round" />
      {/* Legs */}
      <path d="M62 104L74 121L70 143" stroke="#5f5b52" strokeWidth="8.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M68 102L86 117L93 141" stroke="#a67c52" strokeWidth="8.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Shoes */}
      <ellipse cx="73" cy="145" rx="7" ry="3.2" fill="#242420" />
      <ellipse cx="96" cy="143" rx="7" ry="3.2" fill="#242420" />
      {/* Torso (olive sweater) */}
      <path d="M51 74C51 67 67 67 70 76L73 104H52L51 74Z" fill="#66705a" />
      {/* Arm holding phone */}
      <path d="M64 76L77 87L87 82" stroke="#66705a" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="88" cy="81" r="3.5" fill="#d4a373" />
      {/* Mini handheld phone */}
      <rect x="86" y="72" width="8" height="12" rx="1.5" fill="#242420" />
      {/* Head & hair */}
      <circle cx="59" cy="57" r="9.5" fill="#242420" />
      <circle cx="62" cy="59" r="7.5" fill="#d4a373" />
      <path d="M54 55C55 49 65 48 68 54C64 52 58 53 54 55Z" fill="#242420" />
      {/* Speech bubble check */}
      <circle cx="48" cy="41" r="9" fill="#ffffff" stroke="#e3dccd" strokeWidth="1.5" />
      <path d="M44.5 41L47 43.5L51.5 38.5" stroke="#3f6a4d" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function VerifyDesignIllustration() {
  return (
    <svg
      viewBox="0 0 240 165"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="h-36 w-auto transition-transform duration-300 ease-out group-hover:scale-105"
    >
      {/* Floor shadow */}
      <ellipse cx="120" cy="147" rx="92" ry="7" fill="#d8cbb8" fillOpacity="0.45" />

      {/* Wall clock & board */}
      <circle cx="46" cy="40" r="13" fill="#ffffff" stroke="#e3dccd" strokeWidth="2" />
      <path d="M46 33V40L51 43" stroke="#66705a" strokeWidth="1.8" strokeLinecap="round" />

      {/* Lightbulb idea */}
      <circle cx="122" cy="33" r="11" fill="#efe4d8" stroke="#a67c52" strokeWidth="1.6" />
      <path d="M118 44H126M119.5 47H124.5" stroke="#242420" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M122 14V18M104 33H108M136 33H140M109 20L112 23M135 20L132 23" stroke="#a67c52" strokeWidth="1.8" strokeLinecap="round" />

      {/* Design board */}
      <rect x="150" y="25" width="44" height="30" rx="4" fill="#ffffff" stroke="#e3dccd" strokeWidth="1.5" />
      <path d="M158 46L166 37L174 42L185 31" stroke="#66705a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      {/* Left artisan */}
      <path d="M56 76C56 69 72 69 75 78L76 105H55L56 76Z" fill="#a67c52" />
      <circle cx="65" cy="59" r="8.5" fill="#d4a373" />
      <path d="M57 57C58 50 70 50 73 57" fill="#242420" />
      <path d="M72 80L91 88" stroke="#a67c52" strokeWidth="6" strokeLinecap="round" />
      <path d="M62 105L58 142" stroke="#242420" strokeWidth="8" strokeLinecap="round" />
      <path d="M70 105L78 142" stroke="#242420" strokeWidth="8" strokeLinecap="round" />

      {/* Center designer */}
      <path d="M108 74C108 67 126 67 128 76L127 104H107L108 74Z" fill="#66705a" />
      <circle cx="118" cy="57" r="9" fill="#242420" />
      <circle cx="119" cy="59" r="7.5" fill="#d4a373" />
      <path d="M111 78L98 92M125 78L137 91" stroke="#66705a" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M114 104L109 142M124 104L130 142" stroke="#5f5b52" strokeWidth="7.5" strokeLinecap="round" />

      {/* Right specialist */}
      <path d="M158 76C158 69 175 69 177 78L176 106H156L158 76Z" fill="#5f5b52" />
      <circle cx="168" cy="58" r="8.5" fill="#242420" />
      <circle cx="166" cy="60" r="7.2" fill="#8d5524" />
      <path d="M159 80L143 91" stroke="#5f5b52" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M161 106L156 142M171 106L179 142" stroke="#242420" strokeWidth="8" strokeLinecap="round" />

      {/* Shared studio table */}
      <rect x="44" y="97" width="148" height="7" rx="3.5" fill="#242420" />
      <path d="M62 104V146M174 104V146" stroke="#242420" strokeWidth="4" strokeLinecap="round" />

      {/* Laptop & fabric proof */}
      <path d="M84 97L91 81H112L107 97H84Z" fill="#ffffff" stroke="#c9bea9" strokeWidth="1.5" />
      <rect x="122" y="88" width="26" height="9" rx="2" fill="#e8ebe2" stroke="#66705a" strokeWidth="1.4" />
      {/* Approved badge */}
      <circle cx="152" cy="84" r="7" fill="#3f6a4d" />
      <path d="M149 84L151.2 86.2L155.5 81.8" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ReceivePackageIllustration() {
  return (
    <svg
      viewBox="0 0 240 165"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="h-36 w-auto transition-transform duration-300 ease-out group-hover:scale-105"
    >
      {/* Floor shadow */}
      <ellipse cx="120" cy="147" rx="90" ry="7" fill="#d8cbb8" fillOpacity="0.45" />

      {/* Doorway backdrop */}
      <rect x="42" y="24" width="60" height="120" rx="4" fill="#242420" />
      <rect x="48" y="30" width="48" height="114" rx="2" fill="#ffffff" fillOpacity="0.08" />
      <rect x="54" y="38" width="36" height="36" rx="2" fill="#f5f1e8" fillOpacity="0.9" />

      {/* Window backdrop on right */}
      <rect x="150" y="34" width="52" height="50" rx="3" fill="#ffffff" stroke="#e3dccd" strokeWidth="1.5" />
      <line x1="176" y1="34" x2="176" y2="84" stroke="#e3dccd" strokeWidth="1.5" />
      <line x1="150" y1="59" x2="202" y2="59" stroke="#e3dccd" strokeWidth="1.5" />

      {/* Stacked delivery boxes */}
      <rect x="104" y="114" width="32" height="30" rx="3" fill="#efe4d8" stroke="#a67c52" strokeWidth="1.6" />
      <rect x="115" y="114" width="10" height="7" fill="#a67c52" fillOpacity="0.5" />
      <rect x="112" y="88" width="26" height="26" rx="3" fill="#a67c52" />
      <rect x="121" y="88" width="8" height="7" fill="#f5f1e8" fillOpacity="0.7" />

      {/* Happy customer at door */}
      <path d="M62 72C62 65 78 65 80 74L81 103H61L62 72Z" fill="#66705a" />
      <path d="M64 103L61 142M76 103L81 142" stroke="#242420" strokeWidth="8.5" strokeLinecap="round" />
      <ellipse cx="62" cy="144" rx="6.5" ry="3" fill="#242420" />
      <ellipse cx="83" cy="144" rx="6.5" ry="3" fill="#242420" />
      <path d="M77 75L92 67" stroke="#66705a" strokeWidth="6" strokeLinecap="round" />
      <circle cx="94" cy="65" r="3.5" fill="#d4a373" />
      <circle cx="71" cy="54" r="9" fill="#242420" />
      <circle cx="72" cy="56" r="7.2" fill="#d4a373" />

      {/* Courier */}
      <path d="M148 71C148 64 166 64 168 73L167 104H147L148 71Z" fill="#a67c52" />
      <path d="M151 104L146 142M162 104L169 142" stroke="#5f5b52" strokeWidth="8.5" strokeLinecap="round" />
      <ellipse cx="145" cy="144" rx="6.5" ry="3" fill="#242420" />
      <ellipse cx="171" cy="144" rx="6.5" ry="3" fill="#242420" />
      {/* Arm holding parcel */}
      <path d="M150 77L135 88" stroke="#a67c52" strokeWidth="6" strokeLinecap="round" />
      <rect x="128" y="82" width="16" height="12" rx="2" fill="#242420" />
      {/* Cap & face */}
      <circle cx="157" cy="55" r="7.5" fill="#d4a373" />
      <path d="M148 52C149 46 164 46 165 52H145" fill="#66705a" />

      {/* Plant accent on far right */}
      <path d="M192 144C191 131 186 118 190 112C193 110 197 123 196 138" fill="#66705a" />
      <path d="M198 144C200 130 206 118 202 113C199 112 195 125 196 140" fill="#a67c52" />
      <path d="M187 129H205L202 146H190L187 129Z" fill="#242420" />

      {/* Delivery verified badge */}
      <circle cx="176" cy="44" r="10" fill="#ffffff" stroke="#e3dccd" strokeWidth="1.5" />
      <path d="M172 44.5L175 47.5L180.5 41.5" stroke="#3f6a4d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CurvedConnectorArrow({ className = "" }) {
  return (
    <svg
      viewBox="0 0 64 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M4 22C16 22 18 8 28 11C37 14 33 25 46 21C51 19 55 15 59 13"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="3 3"
      />
      <path
        d="M53 10L60 12.5L56.5 19"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const PROCESS_STEPS = [
  {
    number: 1,
    title: "Place Order",
    description:
      "Place your order along with any custom notes or sizing preferences. We gladly accommodate special requests.",
    Illustration: PlaceOrderIllustration,
  },
  {
    number: 2,
    title: "Verify Design",
    description:
      "Verify the tailored proof and fit details shared via phone or email, and finalize expectations with our studio team.",
    Illustration: VerifyDesignIllustration,
  },
  {
    number: 3,
    title: "Receive Package",
    description:
      "We begin crafting upon your approval. Your finished parcel arrives cleanly packaged within 3–5 days, often sooner.",
    Illustration: ReceivePackageIllustration,
  },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.12 } },
};

const cardVariants = {
  hidden: { opacity: 0, y: 20, filter: "blur(4px)" },
  visible: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { type: "spring", duration: 0.65, bounce: 0 },
  },
};

export function CraftingProcess() {
  const site = useSiteSettings();
  const brandName = site.name || siteConfig.name;

  return (
    <section className="border-b border-line bg-page py-16 lg:py-24">
      <Container>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ type: "spring", duration: 0.55, bounce: 0 }}
          className="mx-auto max-w-2xl text-center"
        >
          <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">How it works</p>
          <h2 className="mt-2 font-display text-h2 font-medium tracking-tight text-ink">
            Customization Process at {brandName}
          </h2>
        </motion.div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          className="relative mt-12 grid grid-cols-1 gap-8 md:grid-cols-3 lg:gap-10"
        >
          {PROCESS_STEPS.map((step, index) => {
            const Illustration = step.Illustration;
            return (
              <div key={step.number} className="relative flex flex-col">
                <motion.article
                  variants={cardVariants}
                  className="group relative flex h-full flex-col items-center rounded-2xl border border-line/90 bg-surface px-6 pt-8 pb-8 text-center shadow-[0_10px_28px_-20px_rgb(36_36_32/0.18)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-2 hover:border-accent/40 hover:shadow-[0_26px_48px_-22px_rgb(36_36_32/0.28)]"
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-5 left-5 flex size-10 items-center justify-center rounded-xl border border-charcoal/10 bg-inverse font-display text-label-lg font-semibold text-on-inverse shadow-sm transition-all duration-300 ease-out group-hover:scale-105 group-hover:border-accent group-hover:bg-accent"
                  >
                    0{step.number}
                  </span>

                  <span className="absolute top-5 right-5 rounded-full border border-line bg-page/80 px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-subtle uppercase">
                    Step {step.number}
                  </span>

                  <div className="mt-6 flex h-40 w-full items-center justify-center rounded-xl bg-page/55 p-2 transition-colors duration-300 group-hover:bg-accent-soft/45">
                    <Illustration />
                  </div>

                  <h3 className="mt-4 font-display text-h3 font-medium text-ink transition-colors duration-200 group-hover:text-accent">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 max-w-xs text-body leading-relaxed text-muted">
                    {step.description}
                  </p>
                </motion.article>

                {index < PROCESS_STEPS.length - 1 ? (
                  <CurvedConnectorArrow className="pointer-events-none hidden text-ink/45 md:absolute md:top-28 md:-right-8 md:z-10 md:block md:w-12 lg:-right-9 lg:w-14" />
                ) : null}
              </div>
            );
          })}
        </motion.div>
      </Container>
    </section>
  );
}
