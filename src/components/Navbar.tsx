import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Terminal,
  Radio,
  Layers,
  Server,
  Flame,
  KeyRound,
  DownloadCloud,
  Activity,
  Binary,
  Database,
  GitBranch,
  Code2,
  Lock,
} from 'lucide-react';
import { TelemetryMetrics } from '../types';
import { getStoredApiKey, getStoredTotp, setStoredApiKey, setStoredTotp } from '../services/api';

interface NavbarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  telemetry: TelemetryMetrics;
  isTuiMode: boolean;
  setIsTuiMode: (val: boolean) => void;
  language: 'ua' | 'en';
  setLanguage: (lang: 'ua' | 'en') => void;
  isAttackActive: boolean;
  onToggleAttack: () => void;
  theme: 'light' | 'dark';
  setTheme: (t: 'light' | 'dark') => void;
  isWsConnected?: boolean;
  children?: React.ReactNode;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  setCurrentTab,
  telemetry,
  isTuiMode,
  setIsTuiMode,
  language,
  setLanguage,
  isAttackActive,
  onToggleAttack,
  theme,
  setTheme,
  isWsConnected = false,
  children,
}) => {
  const [authOpen, setAuthOpen] = useState(false);
  const [apiKey, setApiKeyState] = useState('');
  const [totp, setTotpState] = useState('');

  useEffect(() => {
    setApiKeyState(getStoredApiKey() || '');
    setTotpState(getStoredTotp() || '');
  }, []);

  const t = {
    ua: {
      appName: 'OmegaProxy',
      badge: 'vpn.how',
      readingRps: 'RPS',
      readingP95: 'P95',
      readingSockets: 'SOCKETS',
      linkLive: 'WS LIVE',
      linkDown: 'WS OFFLINE',
      groupOperate: 'OPERATE',
      groupReference: 'REFERENCE',
      navMesh: 'Огляд',
      navProtocol: 'Протокол',
      navDb: 'База даних',
      navCore: 'Ядро',
      navRoadmap: 'Дорожня карта',
      navTunnels: 'Тунелі',
      navTraffic: 'Трафік',
      navShield: 'Ліміти',
      navCerts: 'Сертифікати',
      navCLI: 'Агент CLI',
      terminalMode: 'TUI',
      attackRunning: 'Атака...',
      testAttack: 'DDoS тест',
      auth: 'Доступ',
      authTitle: 'Ключ доступу',
      authKey: 'API ключ',
      authTotp: 'TOTP код (6 цифр)',
      authSave: 'Зберегти та перепідключити',
      authClear: 'Очистити',
      console: 'CONSOLE',
    },
    en: {
      appName: 'OmegaProxy',
      badge: 'vpn.how',
      readingRps: 'RPS',
      readingP95: 'P95',
      readingSockets: 'SOCKETS',
      linkLive: 'WS LIVE',
      linkDown: 'WS OFFLINE',
      groupOperate: 'OPERATE',
      groupReference: 'REFERENCE',
      navMesh: 'Overview',
      navProtocol: 'Protocol',
      navDb: 'Database',
      navCore: 'Core',
      navRoadmap: 'Roadmap',
      navTunnels: 'Tunnels',
      navTraffic: 'Traffic',
      navShield: 'Rate limits',
      navCerts: 'Certificates',
      navCLI: 'CLI agent',
      terminalMode: 'TUI',
      attackRunning: 'Attack...',
      testAttack: 'DDoS test',
      auth: 'Access',
      authTitle: 'Access credential',
      authKey: 'API key',
      authTotp: 'TOTP code (6 digits)',
      authSave: 'Save and reconnect',
      authClear: 'Clear',
      console: 'CONSOLE',
    },
  }[language];

  const groups = [
    {
      label: t.groupOperate,
      items: [
        { id: 'tunnels', label: t.navTunnels, icon: Server },
        { id: 'traffic', label: t.navTraffic, icon: Activity },
        { id: 'shield', label: t.navShield, icon: ShieldCheck },
        { id: 'certs', label: t.navCerts, icon: KeyRound },
        { id: 'cli', label: t.navCLI, icon: DownloadCloud },
      ],
    },
    {
      label: t.groupReference,
      items: [
        { id: 'topology', label: t.navMesh, icon: Layers },
        { id: 'core', label: t.navCore, icon: Code2 },
        { id: 'protocol', label: t.navProtocol, icon: Binary },
        { id: 'database', label: t.navDb, icon: Database },
        { id: 'roadmap', label: t.navRoadmap, icon: GitBranch },
      ],
    },
  ];

  const activeLabel = isTuiMode
    ? t.console
    : groups.flatMap((g) => g.items).find((item) => item.id === currentTab)?.label || t.navMesh;

  // Mobile rail keeps Overview first so the default screen is always visible.
  const mobileItems = [groups[1].items[0], ...groups[0].items, ...groups[1].items.slice(1)];

  const selectTab = (id: string) => {
    setIsTuiMode(false);
    setCurrentTab(id);
  };

  const saveAuth = () => {
    setStoredApiKey(apiKey);
    setStoredTotp(totp);
    window.location.reload();
  };

  const clearAuth = () => {
    setStoredApiKey('');
    setStoredTotp('');
    setApiKeyState('');
    setTotpState('');
    window.location.reload();
  };

  const tools = (
    <div className="flex items-center gap-1.5">
      <button
        onClick={onToggleAttack}
        title="Simulate L7 DDoS / SYN Flood attack to test rate limiter"
        className={`flex items-center gap-1.5 px-2.5 py-1.5 border text-[11px] font-[var(--mono)] uppercase tracking-wider transition-colors ${
          isAttackActive
            ? 'border-[var(--bad)] text-[var(--bad)] bg-[var(--surface-2)]'
            : 'border-[var(--line)] text-[var(--muted)] hover:text-[var(--bad)] hover:border-[var(--bad)]'
        }`}
      >
        <Flame className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">{isAttackActive ? t.attackRunning : t.testAttack}</span>
      </button>

      <button
        onClick={() => setIsTuiMode(!isTuiMode)}
        title={t.terminalMode}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 border text-[11px] font-[var(--mono)] uppercase tracking-wider transition-colors ${
          isTuiMode
            ? 'border-[var(--signal)] text-[var(--signal)]'
            : 'border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-strong)]'
        }`}
      >
        <Terminal className="w-3.5 h-3.5" />
        <span className="hidden md:inline">{t.terminalMode}</span>
      </button>

      <button
        onClick={() => setAuthOpen(!authOpen)}
        title={t.auth}
        className="flex items-center gap-1.5 px-2.5 py-1.5 border border-[var(--line)] text-[11px] font-[var(--mono)] uppercase tracking-wider text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-strong)] transition-colors"
      >
        <Lock className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">{t.auth}</span>
      </button>

      <button
        onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
        className="px-2.5 py-1.5 border border-[var(--line)] text-[11px] font-[var(--mono)] uppercase tracking-wider text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-strong)] transition-colors"
        title="Toggle theme"
      >
        {theme === 'light' ? 'DARK' : 'LIGHT'}
      </button>

      <div className="flex items-center border border-[var(--line)] text-[11px] font-[var(--mono)]">
        {(['ua', 'en'] as const).map((lang) => (
          <button
            key={lang}
            onClick={() => setLanguage(lang)}
            className={`px-2 py-1.5 uppercase tracking-wider transition-colors ${
              language === lang
                ? 'bg-[var(--signal)] text-[var(--signal-ink)]'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            {lang}
          </button>
        ))}
      </div>
    </div>
  );

  const authDrawer = authOpen ? (
    <div className="drawer-in px-[var(--gutter)] py-3 border-t border-[var(--line)] bg-[var(--surface)]">
      <div className="flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1">
          <label className="micro block mb-1" htmlFor="auth-key">{t.authKey}</label>
          <input
            id="auth-key"
            type="password"
            autoComplete="off"
            value={apiKey}
            onChange={(e) => setApiKeyState(e.target.value)}
            className="w-full bg-[var(--bg)] border border-[var(--line)] px-2.5 py-1.5 text-xs font-[var(--mono)] text-[var(--text)] focus:border-[var(--signal)] outline-none"
            placeholder="edg_..."
          />
        </div>
        <div className="w-full sm:w-44">
          <label className="micro block mb-1" htmlFor="auth-totp">{t.authTotp}</label>
          <input
            id="auth-totp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={totp}
            onChange={(e) => setTotpState(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="w-full bg-[var(--bg)] border border-[var(--line)] px-2.5 py-1.5 text-xs font-[var(--mono)] text-[var(--text)] focus:border-[var(--signal)] outline-none"
            placeholder="000000"
          />
        </div>
        <div className="flex items-center gap-2">
          <button onClick={saveAuth} className="btn btn-primary">{t.authSave}</button>
          <button onClick={clearAuth} className="btn btn-ghost">{t.authClear}</button>
        </div>
      </div>
      <p className="micro mt-2 normal-case tracking-normal">{t.authTitle}: Bearer key is stored in localStorage, TOTP in sessionStorage.</p>
    </div>
  ) : null;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex font-[var(--sans)]">
      {/* Left instrument sidebar (desktop) */}
      <aside className="hidden lg:flex flex-col w-[232px] shrink-0 sticky top-0 h-screen border-r border-[var(--line)] bg-[var(--surface)]">
        <div className="h-12 px-4 flex items-center gap-3 border-b border-[var(--line)]">
          <div className="relative flex items-center justify-center w-8 h-8 border border-[var(--line-strong)] shrink-0 overflow-hidden" aria-hidden="true">
            <span className="logo-sweep" />
            <Radio className="w-4 h-4 text-[var(--signal)] relative" />
            <span className={`absolute -top-0.5 -right-0.5 w-1.5 h-1.5 ${isWsConnected ? 'bg-[var(--signal)]' : 'bg-[var(--warn)]'}`} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold tracking-tight leading-none">{t.appName}</span>
              <span className="micro border border-[var(--line)] px-1 py-0.5 leading-none !text-[9px]">{t.badge}</span>
            </div>
            <div className="flex items-center gap-1.5 mt-1 font-[var(--mono)] text-[10px] tracking-wider text-[var(--muted)] uppercase">
              <span className={`live-dot w-1.5 h-1.5 ${isWsConnected ? 'bg-[var(--ok)] is-live' : 'bg-[var(--warn)] is-down'}`} />
              {isWsConnected ? t.linkLive : t.linkDown}
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-4 space-y-5" aria-label="Primary">
          {groups.map((group) => (
            <div key={group.label}>
              <div className="flex items-center gap-2 px-2 mb-1.5">
                <span className="micro">{group.label}</span>
                <span className="flex-1 h-px bg-[var(--line)]" />
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentTab === item.id && !isTuiMode;
                  return (
                    <button
                      key={item.id}
                      onClick={() => selectTab(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      data-active={isActive ? 'true' : 'false'}
                      className={`nav-side w-full flex items-center gap-2.5 px-2.5 py-2 text-xs text-left transition-colors ${
                        isActive
                          ? 'text-[var(--signal)] bg-[var(--signal-soft)]'
                          : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--paper-2)]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div>
            <div className="flex items-center gap-2 px-2 mb-1.5">
              <span className="micro">{t.console}</span>
              <span className="flex-1 h-px bg-[var(--line)]" />
            </div>
            <button
              onClick={() => setIsTuiMode(true)}
              data-active={isTuiMode ? 'true' : 'false'}
              className={`nav-side w-full flex items-center gap-2.5 px-2.5 py-2 text-xs text-left transition-colors ${
                isTuiMode
                  ? 'text-[var(--signal)] bg-[var(--signal-soft)]'
                  : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--paper-2)]'
              }`}
            >
              <Terminal className="w-3.5 h-3.5 shrink-0" />
              <span>{t.terminalMode}</span>
            </button>
          </div>
        </nav>

        {/* Live readings rail */}
        <div className="border-t border-[var(--line)] grid grid-cols-3 font-[var(--mono)]">
          <div className="px-3 py-2.5 border-r border-[var(--line)]">
            <span className="micro block !text-[9px]">{t.readingRps}</span>
            <span className="text-xs text-[var(--text)] tabular-nums">{telemetry.currentRps}</span>
          </div>
          <div className="px-3 py-2.5 border-r border-[var(--line)]">
            <span className="micro block !text-[9px]">{t.readingP95}</span>
            <span className="text-xs text-[var(--text)] tabular-nums">{telemetry.p95LatencyMs}<span className="text-[var(--muted)]">ms</span></span>
          </div>
          <div className="px-3 py-2.5">
            <span className="micro block !text-[9px]">{t.readingSockets}</span>
            <span className="text-xs text-[var(--text)] tabular-nums">{telemetry.activeConnections}</span>
          </div>
        </div>
      </aside>

      {/* Workspace column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-40 bg-[var(--bg)] border-b border-[var(--line)]">
          <div className="px-[var(--gutter)] h-12 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {/* Mobile brand */}
              <div className="lg:hidden relative flex items-center justify-center w-7 h-7 border border-[var(--line-strong)] shrink-0 overflow-hidden" aria-hidden="true">
                <span className="logo-sweep" />
                <Radio className="w-3.5 h-3.5 text-[var(--signal)] relative" />
              </div>
              <span className="lg:hidden text-sm font-semibold tracking-tight truncate">{activeLabel}</span>
              <div className="hidden lg:flex items-center gap-2 min-w-0">
                <span className="micro">OMEGAPROXY</span>
                <span className="text-[var(--faint)] font-mono text-[11px]">/</span>
                <span className="text-xs font-mono text-[var(--text)] truncate">{activeLabel}</span>
              </div>
            </div>
            <div className="hidden lg:block">{tools}</div>
            <div className="lg:hidden">{tools}</div>
          </div>
          {authDrawer}
          {/* Mobile nav rail */}
          <nav className="lg:hidden px-[var(--gutter)] flex items-center gap-1 overflow-x-auto border-t border-[var(--line)] py-1" aria-label="Primary mobile">
            {mobileItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id && !isTuiMode;
              return (
                <button
                  key={item.id}
                  onClick={() => selectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  data-active={isActive ? 'true' : 'false'}
                  className={`nav-tab flex items-center gap-1.5 px-2 py-1.5 text-xs whitespace-nowrap transition-colors ${
                    isActive ? 'text-[var(--signal)]' : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </header>

        {children}
      </div>
    </div>
  );
};
