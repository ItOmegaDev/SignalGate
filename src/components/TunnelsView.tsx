import React, { useState } from 'react';
import { 
  Server, 
  Plus, 
  Copy, 
  Check, 
  ExternalLink, 
  Pause, 
  Play, 
  Trash2, 
  Settings2, 
  ShieldCheck, 
  Radio, 
  Zap, 
  Lock, 
  Globe,
  Sliders,
  AlertCircle
} from 'lucide-react';
import { Tunnel, ProtocolType, LocalDiscoveryItem } from '../types';

interface TunnelsViewProps {
  tunnels: Tunnel[];
  onAddTunnel: (tunnel: Partial<Tunnel>) => void;
  onUpdateTunnel: (id: string, updates: Partial<Tunnel>) => void;
  onDeleteTunnel: (id: string) => void;
  discoveredServices: LocalDiscoveryItem[];
  language: 'ua' | 'en';
}

export const TunnelsView: React.FC<TunnelsViewProps> = ({
  tunnels,
  onAddTunnel,
  onUpdateTunnel,
  onDeleteTunnel,
  discoveredServices,
  language,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingTunnel, setEditingTunnel] = useState<Tunnel | null>(null);

  // Form state
  const [formName, setFormName] = useState('');
  const [formSubdomain, setFormSubdomain] = useState('');
  const [formPort, setFormPort] = useState<number>(3000);
  const [formProtocol, setFormProtocol] = useState<ProtocolType>('quic');
  const [formMaxRps, setFormMaxRps] = useState<number>(100);
  const [formBurst, setFormBurst] = useState<number>(150);
  const [formAuthType, setFormAuthType] = useState<'none' | 'token' | 'basic'>('none');
  const [formToken, setFormToken] = useState('');

  const t = {
    ua: {
      title: 'Керування Тунелями та Портами',
      subtitle: 'Динамічна публікація локальних сервісів у глобальний інтернет через зашифрований SignalGate Mesh',
      newTunnelBtn: 'Створити Тунель',
      searchPlaceholder: 'Пошук за назвою, піддоменом або портом...',
      autoDiscoveryTitle: 'Виявлені локальні сервіси (Auto-Discovery):',
      exposeBtn: 'Опублікувати',
      target: 'Цільовий порт',
      streams: 'Потоки',
      traffic: 'Трафік',
      latency: 'Затримка',
      rateLimit: 'Ліміт RPS',
      actions: 'Дії',
      copyUrl: 'Скопіювати URL',
      copied: 'Скопійовано!',
      pause: 'Призупинити',
      resume: 'Відновити',
      edit: 'Налаштування',
      delete: 'Видалити',
      modalTitle: 'Новий тунель зворотного проксі (Reverse Proxy)',
      modalSubtitle: 'Маршрутизація трафіку з піддомену на локальний порт без публічного IP',
      nameLabel: 'Назва сервісу',
      subdomainLabel: 'Піддомен (наприклад: myapp)',
      portLabel: 'Локальний порт (127.0.0.1:port)',
      protoLabel: 'Протокол тунелювання',
      rpsLabel: 'Обмеження запитів (Max RPS)',
      burstLabel: 'Burst ємність (Bucket)',
      authLabel: 'Захист авторизацією',
      createBtn: 'Створити та Активувати Тунель',
      cancelBtn: 'Скасувати',
    },
    en: {
      title: 'Tunnel & Dynamic Port Management',
      subtitle: 'Publish local services to the public internet securely through encrypted SignalGate Mesh',
      newTunnelBtn: 'Create Tunnel',
      searchPlaceholder: 'Filter by name, subdomain, or port...',
      autoDiscoveryTitle: 'Detected Local Services (Auto-Discovery):',
      exposeBtn: 'Expose',
      target: 'Target Port',
      streams: 'Streams',
      traffic: 'Traffic',
      latency: 'Latency',
      rateLimit: 'Rate Limit',
      actions: 'Actions',
      copyUrl: 'Copy URL',
      copied: 'Copied!',
      pause: 'Pause',
      resume: 'Resume',
      edit: 'Configure',
      delete: 'Delete',
      modalTitle: 'New Reverse Proxy Tunnel',
      modalSubtitle: 'Route incoming traffic to local machine port bypassing NAT',
      nameLabel: 'Service Name',
      subdomainLabel: 'Subdomain (e.g. myapp)',
      portLabel: 'Local Port (127.0.0.1:port)',
      protoLabel: 'Tunnel Protocol',
      rpsLabel: 'Max Requests/Sec',
      burstLabel: 'Burst Capacity (Bucket)',
      authLabel: 'Authentication Shield',
      createBtn: 'Create & Activate Tunnel',
      cancelBtn: 'Cancel',
    },
  }[language];

  const handleCopy = (id: string, url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleAutoExpose = (service: LocalDiscoveryItem) => {
    setFormName(service.name);
    setFormSubdomain(service.suggestedSubdomain);
    setFormPort(service.port);
    setFormProtocol(service.serviceType === 'Minecraft' ? 'tcp' : 'quic');
    setIsModalOpen(true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSubdomain || !formPort) return;

    onAddTunnel({
      name: formName || `${formSubdomain} service`,
      subdomain: formSubdomain.toLowerCase().replace(/[^a-z0-9-]/g, ''),
      targetHost: '127.0.0.1',
      targetPort: Number(formPort),
      protocol: formProtocol,
      status: 'online',
      rateLimit: {
        enabled: true,
        maxRps: Number(formMaxRps),
        burst: Number(formBurst),
      },
      auth: {
        enabled: formAuthType !== 'none',
        type: formAuthType,
        token: formToken || undefined,
      },
      headersRewrite: {
        'X-Forwarded-Proto': 'https',
        'X-Real-IP': '$client_ip',
      },
      tags: [formProtocol, String(formPort)],
    });

    setIsModalOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormName('');
    setFormSubdomain('');
    setFormPort(3000);
    setFormProtocol('quic');
    setFormMaxRps(100);
    setFormBurst(150);
    setFormAuthType('none');
    setFormToken('');
  };

  const filteredTunnels = tunnels.filter(
    (t) =>
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.subdomain.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(t.targetPort).includes(searchQuery)
  );

  const formatBytes = (bytes: number) => {
    if (bytes > 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    if (bytes > 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / 1024).toFixed(0)} KB`;
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[var(--paper-2)]/80 border border-[var(--line)] p-5">
        <div>
          <div className="flex items-center gap-2">
 <span className="p-1.5 bg-[var(--accent)]/10 border border-[var(--accent)] text-[var(--accent)]">
              <Server className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-bold text-[var(--text)] tracking-tight font-mono">{t.title}</h1>
          </div>
          <p className="text-sm text-[var(--muted)] mt-1">{t.subtitle}</p>
        </div>

        <button
          onClick={() => {
            resetForm();
            setIsModalOpen(true);
          }}
 className="flex items-center justify-center gap-2 px-4 py-2 bg-[var(--signal)] hover:brightness-110 text-[var(--signal-ink)] font-mono text-sm font-semibold transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>{t.newTunnelBtn}</span>
        </button>
      </div>

      {/* Auto-Discovery Bar */}
 <div className="bg-[var(--paper)]/70 border border-[var(--line)]/90 p-4">
        <div className="flex items-center gap-2 text-xs font-mono font-bold text-[var(--ink-2)] mb-3">
          <Zap className="w-4 h-4 text-[var(--warn)]" />
          <span>{t.autoDiscoveryTitle}</span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {discoveredServices.length === 0 ? (
            <div className="text-xs text-[var(--muted)] py-1 font-mono">
              {language === 'ua' ? 'Локальні порти скануються на 127.0.0.1...' : 'Scanning local ports on 127.0.0.1...'}
            </div>
          ) : (
            discoveredServices.map((service) => (
              <div
                key={service.id}
 className="flex items-center gap-2 px-3 py-1.5 bg-[var(--paper-2)] border border-[var(--line)] text-xs font-mono whitespace-nowrap flex-shrink-0 hover:border-[var(--line)]"
              >
 <span className="w-2 h-2 rounded-full bg-[var(--accent)]"></span>
                <span className="text-[var(--text)] font-medium">{service.name}</span>
                <span className="text-[var(--muted)]">:{service.port}</span>
                {service.isTunneled ? (
 <span className="text-[10px] px-1.5 py-0.5 bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--ok)]">
                    Active
                  </span>
                ) : (
                  <button
                    onClick={() => handleAutoExpose(service)}
 className="text-[10px] px-2 py-0.5 bg-[var(--warn)]/20 hover:bg-[var(--warn)]/20 text-[var(--warn)] border border-[var(--warn)] font-bold transition-colors"
                  >
                    + {t.exposeBtn}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Search Filter */}
      <div className="flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
 className="w-full bg-[var(--paper-2)]/90 border border-[var(--line)] px-3 py-2 text-xs font-mono text-[var(--ink)] text-[var(--muted)] focus:outline-none focus:border-[var(--ok)]"
          />
        </div>
        <div className="text-xs font-mono text-[var(--muted)]">
          Total: <span className="text-[var(--text)] font-bold">{filteredTunnels.length}</span> active tunnels
        </div>
      </div>

      {/* Tunnel Cards Grid */}
      {filteredTunnels.length === 0 ? (
 <div className="bg-[var(--paper)]/70 border border-[var(--line)]/80 p-8 text-center space-y-3 font-mono">
          <Server className="w-10 h-10 text-[var(--faint)] mx-auto" />
          <h3 className="text-sm font-semibold text-[var(--ink-2)]">
            {language === 'ua' ? 'Немає активних тунелів' : 'No active tunnels'}
          </h3>
          <p className="text-xs text-[var(--muted)] max-w-md mx-auto">
            {language === 'ua'
              ? 'Створіть новий тунель через кнопку вище або підключіть локальний Go Agent (go run agent/main.go --port 3000)'
              : 'Create a new tunnel using the button above or connect local Go Agent (go run agent/main.go --port 3000)'}
          </p>
          <button
            onClick={() => {
              resetForm();
              setIsModalOpen(true);
            }}
 className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--signal)] hover:brightness-110 text-[var(--signal-ink)] text-xs font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            {language === 'ua' ? 'Створити перший тунель' : 'Create First Tunnel'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTunnels.map((tunnel, idx) => {
          const publicUrl = `https://${tunnel.subdomain}.signalgate.mesh`;
          const isOnline = tunnel.status === 'online';

          return (
            <div
              key={tunnel.id}
              style={{ animationDelay: `${Math.min(idx, 6) * 45}ms` }}
 className={`row-in bg-[var(--paper-2)]/90 border p-4 transition-colors ${
                isOnline ? 'border-[var(--line)] hover:border-[var(--line)]' : 'border-[var(--line)]/50 opacity-60'
              }`}
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span
 className={`w-2.5 h-2.5 rounded-full ${
                        isOnline ? 'bg-[var(--accent)] ' : 'bg-[var(--surface)]'
                      }`}
                    ></span>
                    <h3 className="font-bold text-[var(--text)] font-mono text-sm">{tunnel.name}</h3>
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-xs font-mono">
                    <span className="text-[var(--accent)] font-medium">{publicUrl}</span>
                    <button
                      onClick={() => handleCopy(tunnel.id, publicUrl)}
                      className="text-[var(--muted)] hover:text-[var(--ink)] transition-colors"
                      title={t.copyUrl}
                    >
                      {copiedId === tunnel.id ? (
                        <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1">
 <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-[var(--paper-2)] text-[var(--ink-2)] border border-[var(--line)] font-bold">
                    {tunnel.protocol}
                  </span>
 <span className="text-[10px] font-mono px-2 py-0.5 bg-[var(--accent-soft)]/80 text-[var(--accent)] border border-[var(--ok)]">
                    TLS 1.3
                  </span>
                </div>
              </div>

              {/* Stats row */}
 <div className="grid grid-cols-4 gap-2 bg-[var(--paper)]/70 p-2.5 border border-[var(--line)]/80 font-mono text-xs mb-3">
                <div>
                  <span className="text-[10px] text-[var(--muted)] block uppercase">{t.target}</span>
                  <span className="text-[var(--text)] font-semibold">:{tunnel.targetPort}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--muted)] block uppercase">{t.streams}</span>
                  <span className="text-[var(--accent)] font-semibold">{tunnel.activeStreams}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--muted)] block uppercase">{t.traffic}</span>
                  <span className="text-[var(--ink-2)]">{formatBytes(tunnel.bytesIn + tunnel.bytesOut)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--muted)] block uppercase">{t.rateLimit}</span>
                  <span className="text-[var(--warn)]">{tunnel.rateLimit.maxRps} r/s</span>
                </div>
              </div>

              {/* Footer actions */}
              <div className="flex items-center justify-between pt-2 border-t border-[var(--line)]/80 text-xs font-mono">
                <div className="flex items-center gap-2 text-[var(--muted)]">
                  <Globe className="w-3.5 h-3.5 text-[var(--muted)]" />
                  <span>NAT: Direct P2P (14ms)</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() =>
                      onUpdateTunnel(tunnel.id, {
                        status: tunnel.status === 'online' ? 'offline' : 'online',
                      })
                    }
 className="p-1.5 hover:bg-[var(--paper-2)] text-[var(--muted)] hover:text-[var(--text)] transition-colors"
                    title={tunnel.status === 'online' ? t.pause : t.resume}
                  >
                    {tunnel.status === 'online' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 text-[var(--accent)]" />}
                  </button>

                  <button
                    onClick={() => onDeleteTunnel(tunnel.id)}
 className="p-1.5 hover:hover:bg-[var(--signal-soft)] text-[var(--muted)] hover:text-[var(--bad)] transition-colors"
                    title={t.delete}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Modal for Creating New Tunnel */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--bg)] animate-fadeIn">
 <div className="bg-[var(--paper-2)] border border-[var(--line)] max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-[var(--text)] font-mono">{t.modalTitle}</h2>
                <p className="text-xs text-[var(--muted)] mt-0.5">{t.modalSubtitle}</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-[var(--muted)] hover:text-[var(--ink-2)] text-sm font-mono"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-3 font-mono text-xs">
              <div>
                <label className="block text-[var(--ink-2)] mb-1">{t.nameLabel}</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Nextcloud Homelab / Vite Dev"
 className="w-full bg-[var(--paper)] border border-[var(--line)] px-3 py-2 text-[var(--text)] focus:outline-none focus:border-[var(--ok)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--ink-2)] mb-1">{t.subdomainLabel}</label>
                  <div className="flex items-center">
                    <input
                      type="text"
                      required
                      value={formSubdomain}
                      onChange={(e) => setFormSubdomain(e.target.value)}
                      placeholder="myapp"
 className="w-full bg-[var(--paper)] border border-[var(--line)] -l px-3 py-2 text-[var(--text)] focus:outline-none focus:border-[var(--ok)]"
                    />
 <span className="bg-[var(--paper-2)] text-[var(--muted)] px-2 py-2 -r border border-l-0 border-[var(--line)] text-[10px]">
                      .signalgate.mesh
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-[var(--ink-2)] mb-1">{t.portLabel}</label>
                  <input
                    type="number"
                    required
                    value={formPort}
                    onChange={(e) => setFormPort(Number(e.target.value))}
 className="w-full bg-[var(--paper)] border border-[var(--line)] px-3 py-2 text-[var(--text)] focus:outline-none focus:border-[var(--ok)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[var(--ink-2)] mb-1">{t.protoLabel}</label>
                  <select
                    value={formProtocol}
                    onChange={(e) => setFormProtocol(e.target.value as ProtocolType)}
 className="w-full bg-[var(--paper)] border border-[var(--line)] px-2 py-2 text-[var(--text)] focus:outline-none focus:border-[var(--ok)] uppercase"
                  >
                    <option value="quic">QUIC (HTTP/3)</option>
                    <option value="http2">HTTP/2</option>
                    <option value="ws">WebSocket</option>
                    <option value="tcp">Raw TCP</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[var(--ink-2)] mb-1">{t.rpsLabel}</label>
                  <input
                    type="number"
                    value={formMaxRps}
                    onChange={(e) => setFormMaxRps(Number(e.target.value))}
 className="w-full bg-[var(--paper)] border border-[var(--line)] px-3 py-2 text-[var(--text)] focus:outline-none focus:border-[var(--ok)]"
                  />
                </div>

                <div>
                  <label className="block text-[var(--ink-2)] mb-1">{t.burstLabel}</label>
                  <input
                    type="number"
                    value={formBurst}
                    onChange={(e) => setFormBurst(Number(e.target.value))}
 className="w-full bg-[var(--paper)] border border-[var(--line)] px-3 py-2 text-[var(--text)] focus:outline-none focus:border-[var(--ok)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[var(--ink-2)] mb-1">{t.authLabel}</label>
                <div className="grid grid-cols-3 gap-2 mb-2">
                  {(['none', 'token', 'basic'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setFormAuthType(type)}
 className={`py-1.5 uppercase border text-center transition-colors ${
                        formAuthType === type
                          ? 'bg-[var(--signal)] text-[var(--signal-ink)] border-[var(--ok)]'
                          : 'bg-[var(--paper)] text-[var(--muted)] border-[var(--line)] hover:text-[var(--text)]'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>

                {formAuthType === 'token' && (
                  <input
                    type="text"
                    value={formToken}
                    onChange={(e) => setFormToken(e.target.value)}
                    placeholder="Enter Secret Bearer Token..."
 className="w-full bg-[var(--paper)] border border-[var(--line)] px-3 py-2 text-[var(--text)] focus:outline-none focus:border-[var(--ok)]"
                  />
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--line)]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
 className="px-4 py-2 bg-[var(--paper-2)] hover:bg-[var(--line)] text-[var(--ink-2)] transition-colors"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="submit"
 className="px-4 py-2 bg-[var(--signal)] hover:brightness-110 text-[var(--signal-ink)] font-semibold transition-colors"
                >
                  {t.createBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
