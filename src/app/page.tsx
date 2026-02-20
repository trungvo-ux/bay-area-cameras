import styles from "./page.module.css";
import MapView from "../components/MapView";
import {
  CameraIcon,
  GlobeIcon,
  HeaderBellIcon,
  HeaderMenuIcon,
  LocationIcon,
  SearchIcon,
  UserCrossIcon,
  UserSettingsIcon,
} from "../components/Icons";

const recentItems = [
  { id: 1, title: "12th St, near BART", city: "San Francisco, CA", status: "Live", time: "9:20PM", tone: "live", highlight: true },
  { id: 2, title: "12th St, near BART", city: "San Francisco, CA", status: "Live", time: "9:20PM", tone: "live" },
  { id: 3, title: "12th St, near BART", city: "San Francisco, CA", status: "Delayed", time: "9:20PM", tone: "delayed" },
  { id: 4, title: "12th St, near BART", city: "San Francisco, CA", status: "Failed", time: "02:00", tone: "danger" },
  { id: 5, title: "12th St, near BART", city: "San Francisco, CA", status: "Delayed", time: "9:20PM", tone: "delayed" },
  { id: 6, title: "12th St, near BART", city: "San Francisco, CA", status: "Live", time: "9:20PM", tone: "live" },
];

const badgePositions = [
  { top: 218, left: 575, type: "camera" },
  { top: 368, left: 804, type: "camera" },
  { top: 524, left: 730, type: "camera" },
  { top: 495, left: 1126, type: "camera" },
  { top: 218, left: 1239, type: "camera" },
  { top: 394, left: 874, type: "alert" },
  { top: 548, left: 841, type: "alert" },
  { top: 339, left: 966, type: "alert" },
  { top: 258, left: 1051, type: "alert" },
  { top: 372, left: 1064, type: "alert" },
  { top: 307, left: 1158, type: "alert" },
];

export default function Home() {
  return (
    <div className={styles.page}>
      <main className={styles.mapShell}>
        <MapView className={styles.map} />

        <header className={styles.header}>
          <HeaderMenuIcon className={styles.headerIcon} />
          <nav className={styles.headerLinks}>
            <span>Map</span>
            <span>News</span>
          </nav>
          <HeaderBellIcon className={styles.headerIcon} />
        </header>

        <aside className={styles.sidebar}>
          <section className={styles.panel}>
            <div className={styles.locationHeader}>
              <div>
                <div className={styles.locationTitle}>San Francisco, CA</div>
                <div className={styles.locationSubtitle}>Tenderloin</div>
              </div>
              <LocationIcon className={styles.headerIcon} />
            </div>
            <div className={styles.divider} />
            <div className={styles.statsRow}>
              <div>
                <div className={styles.statLabel}>Risk</div>
                <div className={styles.statValue}>
                  <span className={`${styles.statusDot} ${styles.statusDanger}`} />
                  <span style={{ color: "var(--red-600)" }}>Danger</span>
                </div>
              </div>
              <div>
                <div className={styles.statLabel}>Reports</div>
                <div className={styles.statValue}>
                  <span className={`${styles.statusDot} ${styles.statusDanger}`} />
                  <span>1,000+ This week</span>
                </div>
              </div>
            </div>
          </section>

          <section className={styles.panelSecondary}>
            <div style={{ paddingLeft: 24, paddingRight: 24 }}>
              <div style={{ fontSize: 18, fontWeight: 500, letterSpacing: "-0.54px" }}>Recent</div>
            </div>
            <div className={styles.searchBox}>
              <SearchIcon width={18} height={18} />
              <span>Search</span>
            </div>
            <div className={styles.tabs}>
              <div className={`${styles.tab} ${styles.tabActive}`}>
                <CameraIcon width={16} height={16} />
                Security
              </div>
              <div className={styles.tab}>
                <UserCrossIcon width={16} height={16} />
                Killings
              </div>
              <div className={styles.tab}>
                <UserSettingsIcon width={16} height={16} />
                Overdose
              </div>
              <div className={styles.tab}>
                <GlobeIcon width={16} height={16} />
                Robberies
              </div>
            </div>
            <div className={styles.recentList}>
              {recentItems.map((item) => (
                <div
                  key={item.id}
                  className={`${styles.recentItem} ${item.highlight ? styles.recentItemHighlight : ""}`}
                >
                  <div style={{ display: "flex", gap: 11, alignItems: "center" }}>
                    <CameraIcon width={16} height={16} />
                    <div>
                      <div className={styles.recentTitle}>{item.title}</div>
                      <div className={styles.recentSubtitle}>{item.city}</div>
                    </div>
                  </div>
                  <div className={styles.recentStatus}>
                    <div className={styles.statValue}>
                      <span
                        className={`${styles.statusDot} ${
                          item.tone === "live"
                            ? styles.statusLive
                            : item.tone === "delayed"
                              ? styles.statusDelayed
                              : styles.statusDanger
                        }`}
                      />
                      <span>{item.status}</span>
                    </div>
                    <div className={styles.recentTime}>{item.time}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </aside>

        <div className={styles.mapSearch}>
          <SearchIcon width={16} height={16} />
          Search for City
        </div>

        {badgePositions.map((badge, index) => (
          <div
            key={`${badge.type}-${index}`}
            className={styles.badge}
            style={{ top: badge.top, left: badge.left }}
          >
            <div className={`${styles.badgeInner} ${badge.type === "alert" ? styles.badgeInnerAlert : ""}`}>
              {badge.type === "alert" ? <UserCrossIcon width={18} height={18} /> : <CameraIcon width={20} height={20} />}
            </div>
          </div>
        ))}

        <section className={styles.infoCard}>
          <div className={`${styles.infoBadge} ${styles.infoBadgeCamera}`}>
            <CameraIcon width={20} height={20} />
          </div>
          <div>
            <div className={styles.infoLabel}>Address</div>
            <div className={styles.infoValue}>12th Turk Street</div>
          </div>
          <div className={styles.infoRow}>
            <div>
              <div className={styles.infoLabel}>Longitude</div>
              <div className={styles.infoValue}>120.302</div>
            </div>
            <div>
              <div className={styles.infoLabel}>Latitude</div>
              <div className={styles.infoValue}>-34.301</div>
            </div>
            <div>
              <div className={styles.infoLabel}>Location</div>
              <div className={styles.infoValue}>N/A</div>
            </div>
          </div>
          <div className={styles.divider} />
          <button className={styles.button} type="button">
            Report
          </button>
          <button className={`${styles.button} ${styles.buttonMuted}`} type="button">
            View Camera
          </button>
        </section>

        <section className={`${styles.infoCard} ${styles.infoCardSecondary}`}>
          <div className={styles.infoBadge}>
            <UserCrossIcon width={18} height={18} />
          </div>
          <div>
            <div className={styles.infoLabel}>Address</div>
            <div className={styles.infoValue}>12th Turk Street</div>
          </div>
          <div>
            <div className={styles.infoLabel}>Vitals</div>
            <div className={styles.infoValue}>2 Decreased at scene, 1 injured</div>
          </div>
          <div className={styles.infoRow}>
            <div>
              <div className={styles.infoLabel}>Longitude</div>
              <div className={styles.infoValue}>120.302</div>
            </div>
            <div>
              <div className={styles.infoLabel}>Latitude</div>
              <div className={styles.infoValue}>-34.301</div>
            </div>
            <div>
              <div className={styles.infoLabel}>Location</div>
              <div className={styles.infoValue}>N/A</div>
            </div>
          </div>
          <div className={styles.divider} />
          <button className={`${styles.button} ${styles.buttonMuted}`} type="button">
            View Report
          </button>
        </section>
      </main>
    </div>
  );
}
