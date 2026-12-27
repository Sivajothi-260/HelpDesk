import { Headset, ShieldCheck, Zap, BarChart3 } from 'lucide-react';
import styles from './AuthLayout.module.css';

export default function AuthLayout({ children }) {
  return (
    <div className={styles.wrapper}>
      <aside className={styles.brandPanel}>
        <div className={styles.logo}>
          <div className={styles.logoIcon}>
            <Headset size={22} />
          </div>
          <span>HelpDesk</span>
        </div>

        <div className={styles.hero}>
          <h1>IT support, streamlined from ticket to resolution.</h1>
          <p>
            One centralized workspace for employees to report issues, IT technicians to collaborate,
            and administrators to monitor SLA performance in real time.
          </p>
          <div className={styles.features}>
            <div className={styles.feature}>
              <div className={styles.featureDot}>
                <Zap size={15} />
              </div>
              <span>Instant ticket routing with unique TCK tracking codes</span>
            </div>
            <div className={styles.feature}>
              <div className={styles.featureDot}>
                <ShieldCheck size={15} />
              </div>
              <span>Role-based access with private technician internal notes</span>
            </div>
            <div className={styles.feature}>
              <div className={styles.featureDot}>
                <BarChart3 size={15} />
              </div>
              <span>Live MongoDB-backed analytics and workload insights</span>
            </div>
          </div>
        </div>

        <div className={styles.footerNote}>
          HelpDesk IT Ticket Management System
        </div>
      </aside>

      <main className={styles.formPanel}>
        <div className={styles.formCard}>
          <div className={styles.mobileLogo}>
            <div className={styles.mobileLogoIcon}>
              <Headset size={18} />
            </div>
            <span>HelpDesk</span>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
