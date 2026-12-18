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

  return (
    <header className="sticky top-0 z-40 bg-[var(--bg)] border-b border-[var(--line)] text-[var(--text)]">
      {/* Instrument bezel: brand, live readings, controls */}
      <div className="px-[var(--gutter)] py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[var(--line)]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative flex items-center justify-center w-8 h-8 border border-[var(--line-strong)] shrink-0 overflow-hidden" aria-hidden="true">
            <span className="logo-sweep" />
            <Radio className="w-4 h-4 text-[var(--signal)] relative" />
            <span className={`absolute -top-0.5 -right-0.5 w-1.5 h-1.5 ${isWsConnected ? 'bg-[var(--signal)]' : 'bg-[var(--warn)]'}`} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-tight leading-none">{t.appName}</span>
              <span className="micro border border-[var(--line)] px-1.5 py-0.5 leading-none">{t.badge}</span>
            </div>
            <div className="flex items-center gap-2 mt-1 font-[var(--mono)] text-[10px] tracking-wider text-[var(--muted)] uppercase">
              <span className={`inline-flex items-center gap-1 ${isWsConnected ? 'text-[var(--ok)]' : 'text-[var(--warn)]'}`}>
                <span className={`live-dot w-1.5 h-1.5 ${isWsConnected ? 'bg-[var(--ok)] is-live' : 'bg-[var(--warn)] is-down'}`} />
                {isWsConnected ? t.linkLive : t.linkDown}
              </span>
            </div>
          </div>
        </div>

        {/* Live readings - actual telemetry only */}
        <div className="hidden lg:flex items-center gap-5 font-[var(--mono)] text-[11px] text-[var(--muted)]">
          <div className="flex items-baseline gap-1.5">
            <span className="micro">{t.readingRps}</span>
            <span className="text-[var(--text)] tabular-nums">{telemetry.currentRps}</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="micro">{t.readingP95}</span>
            <span className="text-[var(--text)] tabular-nums">{telemetry.p95LatencyMs} ms</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="micro">{t.readingSockets}</span>
            <span className="text-[var(--text)] tabular-nums">{telemetry.activeConnections}</span>
          </div>
        </div>

        {/* Tools */}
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
      </div>

      {/* Auth drawer */}
      {authOpen && (
        <div className="drawer-in px-[var(--gutter)] py-3 border-b border-[var(--line)] bg-[var(--surface)]">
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
      )}

      {/* Navigation rail grouped by surface */}
      <nav className="px-[var(--gutter)] flex items-center gap-4 overflow-x-auto" aria-label="Primary">
        {groups.map((group, gi) => (
          <div key={group.label} className={`flex items-center gap-1 py-1.5 ${gi > 0 ? 'border-l border-[var(--line)] pl-4' : ''}`}>
            <span className="micro hidden xl:inline mr-2 shrink-0">{group.label}</span>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id && !isTuiMode;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setIsTuiMode(false);
                    setCurrentTab(item.id);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  data-active={isActive ? 'true' : 'false'}
                  className={`nav-tab flex items-center gap-1.5 px-2.5 py-1.5 text-xs whitespace-nowrap transition-colors ${
                    isActive
                      ? 'text-[var(--signal)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>
    </header>
  );
};
