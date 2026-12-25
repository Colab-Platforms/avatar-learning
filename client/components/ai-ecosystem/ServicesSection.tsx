import Link from "next/link";
import { COMBO_OFFER, type Service } from "./data";
import styles from "./services.module.css";

// Used on the Services page (/services). Links open /book-demo with the service filled in.

const sv = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
export const SERVICE_ICONS: Record<string, React.ReactNode> = {
  web: (<svg {...sv}><rect x="3" y="4.5" width="18" height="15" rx="2.5" /><path d="M3 9h18M6.2 6.8h.01M9 6.8h.01" /></svg>),
  app: (<svg {...sv}><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></svg>),
  marketing: (<svg {...sv}><path d="M4 10v4h3l8 4.5v-13L7 10H4Z" /><path d="M18.5 9.5a3.5 3.5 0 0 1 0 5" /></svg>),
  social: (<svg {...sv}><circle cx="6" cy="12" r="2.6" /><circle cx="17.5" cy="6" r="2.6" /><circle cx="17.5" cy="18" r="2.6" /><path d="m8.4 10.8 6.8-3.6M8.4 13.2l6.8 3.6" /></svg>),
  ugc: (<svg {...sv}><rect x="3" y="6" width="12.5" height="12" rx="2.5" /><path d="m15.5 10.5 5.5-3v9l-5.5-3" /></svg>),
  project: (<svg {...sv}><rect x="4" y="4" width="16" height="16" rx="2.5" /><path d="m7.5 9 1.2 1.2L11 8M13.5 9.2h3M7.5 15l1.2 1.2L11 14M13.5 15.2h3" /></svg>),
};

/** Highlighted combo offer banner. */
export function ComboOffer() {
  return (
    <section aria-labelledby="combo-title" className={styles.offer}>
      <div className={styles.offerText}>
        <span className={styles.badge}>Combo offer</span>
        <h2 id="combo-title" className={styles.offerTitle}>
          {COMBO_OFFER.services[0]} <span className={styles.plus}>+</span> {COMBO_OFFER.services[1]}
        </h2>
        <p className={styles.offerDesc}>{COMBO_OFFER.desc}</p>
      </div>
      <div className={styles.offerAction}>
        <p className={styles.priceBlock}>
          <strong className={styles.price}>{COMBO_OFFER.price}</strong>
          <span className={styles.priceUnit}>{COMBO_OFFER.unit}</span>
        </p>
        <Link href={`/book-demo?service=${COMBO_OFFER.slug}`} className={styles.offerCta}>
          Get this offer
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}

/** Popup content for one service: what it is, highlights, and what we do step by step. */
export function ServiceDetailPanel({ service, titleId }: { service: Service; titleId: string }) {
  return (
    <div className={styles.panel}>
      <div className={styles.panelText}>
        <span className={styles.panelIcon}>{SERVICE_ICONS[service.slug]}</span>
        <h2 id={titleId} className={styles.panelTitle}>{service.name}</h2>
        <p className={styles.panelInfo}>{service.info}</p>
        <p style={{ margin: 0, fontSize: 16, color: "#c3cad2" }}>
          <strong style={{ fontSize: 30, fontWeight: 600, letterSpacing: "-0.03em", color: "#f4f6f8" }}>{service.price.amount}</strong>
          {service.price.unit && <> {service.price.unit}</>}
        </p>
        <ul className={styles.chips}>
          {service.bullets.map((b) => (
            <li key={b} className={styles.chip}>{b}</li>
          ))}
        </ul>
        <Link href={`/book-demo?service=${service.slug}`} className={styles.panelCta}>
          Enquire about this service
          <span aria-hidden="true">→</span>
        </Link>
      </div>
      <div className={styles.panelSteps}>
        <h3 className={styles.stepsTitle}>What we do</h3>
        <ol className={styles.steps}>
          {service.steps.map((s, i) => (
            <li key={s.t} className={styles.step}>
              <span aria-hidden="true" className={styles.stepNum}>{i + 1}</span>
              <span>
                <strong className={styles.stepName}>{s.t}</strong>
                <span className={styles.stepDesc}>{s.d}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
