import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './fonts.js';
import './styles.css';
import './utilities.css';
import './components/pressed.css';
import App from './App.js';
import ErrorBoundary from './components/ErrorBoundary.js';
import TermsGuard from './components/TermsGuard.js';
import { Splash } from './components/Splash.js';
import { setAdmin, setPaid } from './features.js';
import { inAndroidApp } from './lib/androidApp.js';
import { applyAppearance } from './lib/appearance.js';
import { decideGate, quickGate } from './lib/gate.js';
import { isPlansPath } from './lib/plansPage.js';
import { initPwa } from './lib/pwa.js';
import { LS } from './lib/storage.js';
import { startUsage } from './lib/usage.js';
import { apiSyncEnabled, FLAG_KEY } from './sync/flag.js';
import { createAccountClient } from './sync/account.js';
import { applyDevUserFromUrl, signIn as devHeaders } from './sync/devUser.js';
import { installErrorReporting, reportCaught, sendReport } from './sync/reportErrors.js';
import { useAppStore } from './store/useAppStore.js';

applyAppearance();
initPwa();
applyDevUserFromUrl(); // development only: ?devUser=off to be a stranger
// Errors on this phone reach the server's log in every build, syncing on or not (ADR 013). Not in development, where the console is right there.
if (!import.meta.env.DEV) installErrorReporting({ version: __APP_VERSION__, send: sendReport });

// An error React caught (an ErrorBoundary, an error it recovered from, or one nothing caught) never reaches window's error event, so it is
// handed to the reporter (sync/reportErrors.ts) here, with the same once-each and per-load limit. Not sent in a development build.
const handed = (error: unknown) => { console.error(error); reportCaught(error); };
const root = createRoot(document.getElementById('root')!, { onCaughtError: handed, onUncaughtError: handed, onRecoverableError: handed });
const show = (node: ReactNode) => root.render(<StrictMode>{node}</StrictMode>);
// Start loading before the first render. Saved in this browser, the data is read right away, so the
// first frame already shows it instead of a "Loading…" frame that the page then jumps away from.
const openApp = () => { useAppStore.getState().init(); show(<ErrorBoundary where="app"><TermsGuard><App /></TermsGuard></ErrorBoundary>); learnAdmin(); startUsage(useAppStore); };

// With syncing on, ask the API whether this account is an admin (src/features.ts). Offline or unreachable keeps what the browser last knew.
function learnAdmin() {
  if (!apiSyncEnabled(LS.get(FLAG_KEY), import.meta.env.VITE_API_SYNC)) return;
  void createAccountClient({ headers: devHeaders }).me().then(s => {
    if (s.status === 'signed-in') { setAdmin(s.isAdmin); setPaid(s.isPaid); }
    else if (s.status === 'signed-out') { setAdmin(false); setPaid(false); }
  }).catch(reportCaught); // a failed check keeps what the browser last knew
}

// With syncing on, a visitor this browser has never seen signed in gets the landing page instead of the app (src/lib/gate.ts). Everyone
// else, and every build with syncing off, goes straight to the app exactly as before, with nothing to wait for.
//
// The public Plans page (/plans) is shown to anyone, signed in or not, and never mounts the app. Inside the Android app it is not
// shown at all (the Play build carries no prices, ADR 065 point 8 and ADR 078): the address goes back to / and the gate below decides as usual.
const onPlans = isPlansPath(window.location.pathname) && !inAndroidApp();
if (isPlansPath(window.location.pathname) && !onPlans) window.history.replaceState(null, '', '/');
if (onPlans) {
  // Loaded on demand: the Plans page is its own small chunk, so the app and the landing page do not carry it.
  void import('./components/Plans.js').then(m => show(<m.default />), () => window.location.replace('/'));
} else if (quickGate(apiSyncEnabled(LS.get(FLAG_KEY), import.meta.env.VITE_API_SYNC), LS) === 'app') {
  openApp();
} else {
  show(<Splash />);
  decideGate(createAccountClient({ headers: devHeaders }).me, LS, reportCaught)
    .then(d => (d === 'app' ? openApp() : import('./components/Landing.js').then(l => show(<l.default offline={d === 'landing-offline'} />))))
    .catch(reportCaught); // the landing page is its own chunk; a failed load leaves the splash
}
