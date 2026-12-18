import React, { useState } from 'react';
import { 
  Globe, 
  ShieldCheck, 
  Lock, 
  Cpu, 
  HardDrive, 
  ArrowDown, 
  Wifi, 
  Activity, 
  CheckCircle2, 
  Layers, 
  Zap, 
  ExternalLink,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { TelemetryMetrics, Tunnel, ProtocolType } from '../types';
import { SignalScope } from './SignalScope';

interface MeshTopologyProps {
  telemetry: TelemetryMetrics;
  tunnels: Tunnel[];
  language: 'ua' | 'en';
  onNavigateToTab: (tab: string) => void;
}

export const MeshTopology: React.FC<MeshTopologyProps> = ({
  telemetry,
  tunnels,
  language,
  onNavigateToTab,
}) => {
  const [selectedProtocol, setSelectedProtocol] = useState<ProtocolType>('quic');
  const [natTestStatus, setNatTestStatus] = useState<'idle' | 'testing' | 'success'>('idle');
  const [activeTraceStep, setActiveTraceStep] = useState<number | null>(null);
  const [isTracing, setIsTracing] = useState<boolean>(false);

  const t = {
    ua: {
      title: 'Архітектура Traffic Mesh та Маршрутизація',
      subtitle: 'Розподілений Edge Router на базі Go/Rust з тунелюванням крізь NAT для локальних сервісів',
      clientTitle: 'Клієнти в глобальному інтернеті',
      clientDesc: 'HTTP/1.1, HTTP/2, HTTP/3 (QUIC) запити з усього світу, браузери, мобільні додатки та API споживачі',
      edgeTitle: 'VPS / Cloud Gateway (Edge Node)',
      edgeLocation: 'Конфігурується прапорцем -domain (SNI TLS termination)',
      edgeFeature1: 'Traffic Router: Rust/Go Core (Epoll / async I/O, C10K concurrency)',
      edgeFeature2: 'TLS Termination: Автоматичний випуск Let\'s Encrypt Wildcard (*.signalgate.mesh)',
      edgeFeature3: 'DDoS Shield & Rate Limiter: Алгоритм Token Bucket у пам\'яті процесу',
      tunnelTitle: 'Зашифрований Мультиплексований Тунель',
      natTraversal: 'Транспорт: TCP тунель із TLS за замовчуванням',
      streamMultiplexing: 'Мультиплексування 1000+ віртуальних потоків через одне з\'єднання',
      localTitle: 'Локальна машина розробника (Client Agent)',
      localDesc: 'Домашній сервер, ноутбук або Raspberry Pi без білої публічної IP-адреси',
      localFeature1: 'Local Proxy Agent (CLI бінарник без зайвих залежностей)',
      localFeature2: 'Dynamic Port Mapping & Auto Discovery (автовиявлення портів 8080, 5173, 8000)',
      localFeature3: 'Локальний REST API та моніторинг стану з\'єднання',
      runNatTest: 'Перевірка NAT (локальна)',
      natSuccess: 'Локальна перевірка завершена: NAT-зонд не виконувався в UI',
      metricsHeader: 'Телеметрія Edge Мережі в реальному часі',
      activeTunnels: 'Активні тунелі',
      rps: 'RPS (Запитів/сек)',
      latencyP50: 'Затримка p50 / p95 / p99',
      bandwidth: 'Пропускна здатність',
      cpuRam: 'Ресурси SignalGate Gateway',
      tracerTitle: 'Інтерактивний Трасувальник Пакета (6 Етапів Обробки)',
      tracerSubtitle: 'Покрокова візуалізація проходження запиту від клієнта через SignalGate Gateway та тунель до localhost:3000',
      runTraceBtn: 'Запустити Трасування Запиту',
      tracing: 'Трасування...',
    },
    en: {
      title: 'Traffic Mesh Architecture & Edge Routing',
      subtitle: 'Distributed Go/Rust-powered Edge Router with encrypted NAT-bypassing tunnels for local servers',
      clientTitle: 'Clients in the Global Internet',
      clientDesc: 'HTTP/1.1, HTTP/2, HTTP/3 (QUIC) incoming traffic, browsers, mobile clients & API consumers',
      edgeTitle: 'VPS / Cloud Gateway (Edge Node)',
      edgeLocation: 'Configured via -domain flag (SNI TLS termination)',
      edgeFeature1: 'Traffic Router: Rust/Go Core (Epoll / async I/O, C10K concurrency)',
      edgeFeature2: 'TLS Termination: Automated Let\'s Encrypt Wildcard (*.signalgate.mesh)',
      edgeFeature3: 'DDoS Shield & Rate Limiter: In-process Token Bucket algorithm',
      tunnelTitle: 'Encrypted Multiplexed Tunnel',
      natTraversal: 'Transport: TCP tunnel with TLS enabled by default',
      streamMultiplexing: 'Multiplexing 1000+ virtual streams through a single connection',
      localTitle: 'Developer Local Machine (Client Agent)',
      localDesc: 'Homelab server, workstation, or Raspberry Pi behind ISP CGNAT with no public IP',
      localFeature1: 'Local Proxy Agent (Standalone lightweight CLI binary)',
      localFeature2: 'Dynamic Port Mapping & Auto Discovery (auto-detecting 8080, 5173, 8000)',
      localFeature3: 'Local REST API & connection health watchdog',
      runNatTest: 'NAT check (local UI)',
      natSuccess: 'Local check finished: no STUN probe is executed from the UI',
      metricsHeader: 'Real-time SignalGate Mesh Telemetry',
      activeTunnels: 'Active Tunnels',
      rps: 'RPS (Req/Sec)',
      latencyP50: 'Latency p50 / p95 / p99',
      bandwidth: 'Bandwidth (In / Out)',
      cpuRam: 'SignalGate Gateway Resources',
      tracerTitle: 'Interactive 6-Stage Packet Tracer',
      tracerSubtitle: 'Step-by-step inspection from internet client through SignalGate Gateway & tunnel to localhost:3000',
      runTraceBtn: 'Trace Sample Request',
      tracing: 'Tracing...',
    },
  }[language];

  const handleStartTrace = () => {
    if (isTracing) return;
    setIsTracing(true);
    setActiveTraceStep(1);

    const stepInterval = setInterval(() => {
      setActiveTraceStep((prev) => {
        if (prev === null || prev >= 6) {
          clearInterval(stepInterval);
          setIsTracing(false);
          return 6;
        }
        return prev + 1;
      });
    }, 600);
  };

  const handleRunNat = () => {
    setNatTestStatus('testing');
    setTimeout(() => {
      setNatTestStatus('success');
      setTimeout(() => setNatTestStatus('idle'), 5000);
    }, 900);
  };

  const formatBandwidth = (bps: number) => {
    if (bps > 1024 * 1024) return `${(bps / (1024 * 1024)).toFixed(2)} MB/s`;
    return `${(bps / 1024).toFixed(1)} KB/s`;
  };

  // Only animate packets when there is real traffic or an active trace.
  const hasFlow = telemetry.currentRps > 0 || isTracing || tunnels.some((tun) => tun.status === 'online');

  return (
    <div className="space-y-6">
      {/* Top Header & Quick Metrics Bar */}
 <div className="bg-[var(--paper-2)]/80 border border-[var(--line)] p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
 <span className="p-1.5 bg-[var(--accent)]/10 border border-[var(--accent)] text-[var(--accent)]">
                <Layers className="w-5 h-5" />
              </span>
              <h1 className="text-xl font-bold text-[var(--text)] tracking-tight font-mono">{t.title}</h1>
            </div>
            <p className="text-sm text-[var(--muted)] mt-1 max-w-2xl">{t.subtitle}</p>
          </div>

          {/* Quick NAT test & protocol badge */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleRunNat}
              disabled={natTestStatus === 'testing'}
 className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--accent-soft)]/60 hover:bg-[var(--accent-soft)]/60 border border-[var(--accent)] text-[var(--accent)] text-xs font-mono transition-colors"
            >
              <Zap className={`w-3.5 h-3.5 ${natTestStatus === 'testing' ? 'animate-spin' : 'text-[var(--accent)]'}`} />
              <span>{natTestStatus === 'testing' ? 'Checking...' : t.runNatTest}</span>
            </button>
          </div>
        </div>

        {natTestStatus === 'success' && (
 <div className="mt-3 py-2 px-3 bg-[var(--accent-soft)]/70 border border-[var(--accent)] text-[var(--accent)] text-xs font-mono flex items-center gap-2 animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent)] flex-shrink-0" />
            <span>{t.natSuccess}</span>
          </div>
        )}

        {/* Real-time quick telemetry stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mt-4 pt-4 border-t border-[var(--line)]/80">
 <div className="bg-[var(--paper)]/60 border border-[var(--line)]/60 p-3">
            <span className="text-[11px] text-[var(--muted)] uppercase tracking-wider font-mono block">{t.rps}</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold font-mono text-[var(--accent)]">{telemetry.currentRps}</span>
              <span className="text-xs text-[var(--muted)] font-mono">peak: {telemetry.peakRps}</span>
            </div>
          </div>

 <div className="bg-[var(--paper)]/60 border border-[var(--line)]/60 p-3">
            <span className="text-[11px] text-[var(--muted)] uppercase tracking-wider font-mono block">{t.latencyP50}</span>
            <div className="flex items-baseline gap-1.5 mt-1 font-mono">
              <span className="text-xl font-bold text-[var(--text)]">{telemetry.p50LatencyMs}ms</span>
              <span className="text-xs text-[var(--muted)]">/</span>
              <span className="text-xs text-[var(--warn)]">{telemetry.p95LatencyMs}ms</span>
              <span className="text-xs text-[var(--muted)]">/</span>
              <span className="text-xs text-[var(--bad)]">{telemetry.p99LatencyMs}ms</span>
            </div>
          </div>

 <div className="bg-[var(--paper)]/60 border border-[var(--line)]/60 p-3">
            <span className="text-[11px] text-[var(--muted)] uppercase tracking-wider font-mono block">{t.bandwidth}</span>
            <div className="text-sm font-bold font-mono text-[var(--text)] mt-1">
              ↓ {formatBandwidth(telemetry.bandwidthInBps)}
              <span className="text-[var(--muted)] font-normal ml-1">/ ↑ {formatBandwidth(telemetry.bandwidthOutBps)}</span>
            </div>
          </div>

 <div className="bg-[var(--paper)]/60 border border-[var(--line)]/60 p-3">
            <span className="text-[11px] text-[var(--muted)] uppercase tracking-wider font-mono block">C10K Concurrency</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold font-mono text-[var(--text)]">{telemetry.activeConnections}</span>
              <span className="text-xs text-[var(--accent)] font-mono">epoll streams</span>
            </div>
          </div>

 <div className="bg-[var(--paper)]/60 border border-[var(--line)]/60 p-3 col-span-2 sm:col-span-1">
            <span className="text-[11px] text-[var(--muted)] uppercase tracking-wider font-mono block">{t.cpuRam}</span>
            <div className="flex items-baseline gap-2 mt-1 font-mono text-xs">
              <span className="text-[var(--accent)] font-bold">{telemetry.edgeCpuPercent}% CPU</span>
              <span className="text-[var(--faint)]">•</span>
              <span className="text-[var(--ink-2)]">{telemetry.edgeMemoryMb} MB</span>
            </div>
          </div>
        </div>
        <div className="mt-3">
          <SignalScope telemetry={telemetry} language={language} />
        </div>
      </div>

      {/* Main Architecture Diagram (2 Blocks Connected by Encrypted Tunnel) */}
 <div className="relative bg-[var(--paper)]/90 border border-[var(--line)] p-6 overflow-hidden">
        {/* Decorative subtle background grid */}

        <div className="relative max-w-3xl mx-auto space-y-6">
          {/* Block 1: Internet Clients */}
 <div className="bg-[var(--paper-2)]/90 border border-[var(--line)]/80 p-4 text-center relative hover:border-[var(--line-strong)] transition-colors">
            <div className="flex items-center justify-center gap-2 mb-1">
              <Globe className="w-5 h-5 text-[var(--signal)]" />
              <h3 className="font-bold text-[var(--text)] font-mono text-base">{t.clientTitle}</h3>
            </div>
            <p className="text-xs text-[var(--muted)] max-w-xl mx-auto">{t.clientDesc}</p>
            <div className="flex items-center justify-center gap-2 mt-2 font-mono text-[11px]">
 <span className="px-2 py-0.5 bg-[var(--paper-2)] text-[var(--signal)] border border-[var(--line)]">HTTPS 443</span>
 <span className="px-2 py-0.5 bg-[var(--paper-2)] text-[var(--accent)] border border-[var(--line)]">HTTP/3 QUIC (UDP 443)</span>
 <span className="px-2 py-0.5 bg-[var(--paper-2)] text-[var(--accent)] border border-[var(--line)]">WSS (WebSockets)</span>
            </div>
          </div>

          {/* Animated Flow Arrow 1 */}
          <div className="flex flex-col items-center justify-center">
            <div className={`h-10 w-0.5 bg-[var(--signal)] flow-connector ${hasFlow ? 'is-active' : ''}`}>
              <span className="flow-packet" />
              <span className="flow-packet" />
            </div>
            <ArrowDown className="w-5 h-5 text-[var(--accent)] -mt-1" />
          </div>

          {/* Block 2: VPS / Cloud Gateway (Edge Node) */}
 <div className="bg-[var(--accent-soft)]/20 border-2 border-[var(--accent)] p-5 relative">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--accent)] pb-3 mb-4">
              <div className="flex items-center gap-2.5">
 <div className="p-2 bg-[var(--accent)]/10 border border-[var(--accent)] text-[var(--accent)]">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-[var(--text)] font-mono text-base flex items-center gap-2">
                    <span>{t.edgeTitle}</span>
 <span className="text-[10px] px-2 py-0.5  bg-[var(--accent)]/20 text-[var(--accent)] border border-[var(--accent)] font-semibold">
                      EDGE CORE
                    </span>
                  </h3>
                  <div className="text-xs text-[var(--muted)] font-mono flex items-center gap-1.5 mt-0.5">
 <span className="w-2 h-2 rounded-full bg-[var(--accent)]"></span>
                    <span>{t.edgeLocation}</span>
                  </div>
                </div>
              </div>

              {/* Edge Node Specs */}
              <div className="flex items-center gap-2 font-mono text-xs text-[var(--ink-2)]">
 <span className="bg-[var(--paper-2)]/80 px-2 py-1 border border-[var(--line)]">
                  Epoll / Async I/O
                </span>
 <span className="bg-[var(--paper-2)]/80 px-2 py-1 border border-[var(--line)] text-[var(--accent)]">
                  Zero-Copy Sockets
                </span>
              </div>
            </div>

            {/* Edge Node Capabilities */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div 
                onClick={() => onNavigateToTab('traffic')} 
 className="bg-[var(--paper-2)]/70 border border-[var(--line)] p-3 hover:border-[var(--accent)] cursor-pointer transition-colors group"
              >
                <div className="text-xs font-bold text-[var(--text)] font-mono flex items-center justify-between mb-1">
                  <span>1. Traffic Router</span>
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--muted)] group-hover:text-[var(--accent)] transition-colors" />
                </div>
                <p className="text-[11px] text-[var(--muted)] leading-relaxed">{t.edgeFeature1}</p>
              </div>

              <div 
                onClick={() => onNavigateToTab('certs')} 
 className="bg-[var(--paper-2)]/70 border border-[var(--line)] p-3 hover:border-[var(--accent)] cursor-pointer transition-colors group"
              >
                <div className="text-xs font-bold text-[var(--text)] font-mono flex items-center justify-between mb-1">
                  <span>2. TLS & Let's Encrypt</span>
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--muted)] group-hover:text-[var(--accent)] transition-colors" />
                </div>
                <p className="text-[11px] text-[var(--muted)] leading-relaxed">{t.edgeFeature2}</p>
              </div>

              <div 
                onClick={() => onNavigateToTab('shield')} 
 className="bg-[var(--paper-2)]/70 border border-[var(--line)] p-3 hover:border-[var(--accent)] cursor-pointer transition-colors group"
              >
                <div className="text-xs font-bold text-[var(--text)] font-mono flex items-center justify-between mb-1">
                  <span>3. Rate Limiting & Shield</span>
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--muted)] group-hover:text-[var(--accent)] transition-colors" />
                </div>
                <p className="text-[11px] text-[var(--muted)] leading-relaxed">{t.edgeFeature3}</p>
              </div>
            </div>
          </div>

          {/* Encrypted Tunnel Connector */}
 <div className="bg-[var(--surface)] border border-[var(--accent)] p-3.5 text-center relative">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[var(--accent)]" />
                <span className="font-bold text-[var(--text)] text-xs font-mono">{t.tunnelTitle}</span>
 <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[var(--accent)]/20 text-[var(--accent)]">
                  TLS 1.2+
                </span>
              </div>

              {/* Protocol selector for the tunnel */}
 <div className="flex items-center gap-1 bg-[var(--paper-2)]/80 p-0.5 border border-[var(--line)] text-[11px] font-mono">
                {(['quic', 'http2', 'ws', 'tcp'] as ProtocolType[]).map((proto) => (
                  <button
                    key={proto}
                    onClick={() => setSelectedProtocol(proto)}
 className={`px-2 py-0.5 uppercase font-semibold transition-colors ${
                      selectedProtocol === proto
                        ? 'bg-[var(--signal)] text-[var(--signal-ink)]'
                        : 'text-[var(--muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    {proto}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 pt-2 border-t border-[var(--accent)] text-[11px] font-mono text-[var(--ink-2)]">
              <div className="flex items-center gap-1.5 justify-center sm:justify-start">
 <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]"></span>
                <span>{t.natTraversal}</span>
              </div>
              <div className="flex items-center gap-1.5 justify-center sm:justify-end text-[var(--accent)]">
                <Activity className="w-3.5 h-3.5" />
                <span>Jitter: {telemetry.tunnelJitterMs}ms • Loss: {telemetry.packetLossPercent}%</span>
              </div>
            </div>
          </div>

          {/* Animated Flow Arrow 2 */}
          <div className="flex flex-col items-center justify-center">
            <div className={`h-10 w-0.5 bg-[var(--signal)] flow-connector ${hasFlow ? 'is-active' : ''}`}>
              <span className="flow-packet" />
              <span className="flow-packet" />
            </div>
            <ArrowDown className="w-5 h-5 text-[var(--signal)] -mt-1" />
          </div>

          {/* Block 3: Local Developer Machine (Client Agent) */}
 <div className="bg-[var(--paper-2)]/90 border-2 border-[var(--signal)]/40 p-5 relative">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--line)] pb-3 mb-4">
              <div className="flex items-center gap-2.5">
 <div className="p-2 bg-[var(--signal)]/10 border border-[var(--signal)]/40 text-[var(--signal)]">
                  <HardDrive className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-[var(--text)] font-mono text-base flex items-center gap-2">
                    <span>{t.localTitle}</span>
 <span className="text-[10px] px-2 py-0.5  bg-[var(--signal)]/20 text-[var(--signal)] border border-[var(--signal)]/30 font-semibold">
                      CLIENT AGENT
                    </span>
                  </h3>
                  <div className="text-xs text-[var(--muted)] font-mono mt-0.5">{t.localDesc}</div>
                </div>
              </div>

              <button
                onClick={() => onNavigateToTab('cli')}
 className="flex items-center gap-1.5 px-3 py-1 bg-[var(--paper-2)] hover:bg-[var(--line)] text-[var(--ink)] text-xs font-mono transition-colors"
              >
                <span>CLI Specs</span>
                <ExternalLink className="w-3 h-3 text-[var(--muted)]" />
              </button>
            </div>

            {/* Local Features */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
 <div className="bg-[var(--paper)]/70 border border-[var(--line)]/80 p-3">
                <span className="text-xs font-bold text-[var(--signal)] font-mono block mb-1">Local Proxy CLI</span>
                <p className="text-[11px] text-[var(--muted)]">{t.localFeature1}</p>
              </div>
 <div className="bg-[var(--paper)]/70 border border-[var(--line)]/80 p-3">
                <span className="text-xs font-bold text-[var(--signal)] font-mono block mb-1">Auto Port Discovery</span>
                <p className="text-[11px] text-[var(--muted)]">{t.localFeature2}</p>
              </div>
 <div className="bg-[var(--paper)]/70 border border-[var(--line)]/80 p-3">
                <span className="text-xs font-bold text-[var(--signal)] font-mono block mb-1">Local REST API</span>
                <p className="text-[11px] text-[var(--muted)]">{t.localFeature3}</p>
              </div>
            </div>

            {/* Currently Active Local Mappings */}
 <div className="bg-[var(--paper)]/80 border border-[var(--line)] p-3">
              <div className="text-xs font-bold text-[var(--ink-2)] font-mono mb-2 flex items-center justify-between">
                <span>Active Local Port Mappings ({tunnels.length})</span>
                <button
                  onClick={() => onNavigateToTab('tunnels')}
                  className="text-xs text-[var(--accent)] hover:underline"
                >
                  Manage All →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-xs">
                {tunnels.length === 0 ? (
                  <div className="col-span-2 text-[var(--muted)] py-3 text-center">
                    {language === 'ua' ? 'Немає активних тунелів. Створіть перший тунель у вкладці Tunnels.' : 'No active tunnels. Create one in the Tunnels tab.'}
                  </div>
                ) : (
                  tunnels.map((tun) => (
 <div key={tun.id} className="flex items-center justify-between p-2 bg-[var(--paper-2)] border border-[var(--line)]">
                      <div className="flex items-center gap-1.5 truncate">
 <span className="w-2 h-2 rounded-full bg-[var(--accent)] flex-shrink-0"></span>
                        <span className="text-[var(--accent)] font-medium truncate">{tun.subdomain}.signalgate.mesh</span>
                      </div>
                      <div className="text-[var(--muted)] flex items-center gap-1 flex-shrink-0">
                        <span>→</span>
 <span className="text-[var(--text)] bg-[var(--paper-2)] px-1.5 py-0.5 text-[11px]">
                          :{tun.targetPort}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive 6-Stage Packet Journey Visualizer */}
 <div className="bg-[var(--paper-2)]/90 border border-[var(--line)] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--line)] pb-4">
          <div>
            <div className="flex items-center gap-2">
 <span className="p-1.5 bg-[var(--accent)]/10 border border-[var(--accent)] text-[var(--accent)]">
                <Zap className="w-4 h-4" />
              </span>
              <h2 className="text-base font-bold text-[var(--text)] font-mono">{t.tracerTitle}</h2>
            </div>
            <p className="text-xs text-[var(--muted)] mt-1">{t.tracerSubtitle}</p>
          </div>

          <button
            onClick={handleStartTrace}
            disabled={isTracing}
 className="flex items-center gap-2 px-4 py-2 bg-[var(--signal)] hover:brightness-110 text-[var(--signal-ink)] text-xs font-mono font-bold transition-colors disabled:opacity-50"
          >
            <Zap className={`w-3.5 h-3.5 ${isTracing ? 'animate-pulse-ring text-[var(--warn)]' : ''}`} />
            <span>{isTracing ? t.tracing : t.runTraceBtn}</span>
          </button>
        </div>

        {/* Trace progress: scales with the current stage */}
        <div className="h-0.5 w-full bg-[var(--line)] overflow-hidden">
          <div
            className="h-full w-full bg-[var(--signal)] trace-progress"
            style={{ transform: `scaleX(${activeTraceStep ? activeTraceStep / 6 : 0})` }}
          />
        </div>

        {/* 6 Stage Horizontal / Grid Flow */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 font-mono text-xs">
          {/* Stage 1: Ingress Listener */}
          <div
 className={`p-3.5 border trace-stage ${
              activeTraceStep === 1
                ? 'bg-[var(--accent-soft)]/80 border-[var(--ok)] is-active'
                : activeTraceStep && activeTraceStep > 1
                ? 'bg-[var(--paper-2)] border-[var(--line)] opacity-90'
                : 'bg-[var(--paper)]/60 border-[var(--line)]'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] uppercase font-bold text-[var(--muted)]">Stage 1: Ingress</span>
 <span className="text-[10px] text-[var(--accent)] bg-[var(--accent-soft)]/60 px-1.5 py-0.5 border border-[var(--accent)]">
                0.22 ms
              </span>
            </div>
            <h4 className="font-bold text-[var(--text)] text-xs">Ingress Listener (Netty / Tokio)</h4>
            <p className="text-[11px] text-[var(--muted)] mt-1 leading-relaxed">
              Accepts client socket on :443. Peeks first packet chunk to parse SNI / Host: <span className="text-[var(--accent)]">cloud.signalgate.mesh</span>
            </p>
          </div>

          {/* Stage 2: TLS Termination */}
          <div
 className={`p-3.5 border trace-stage ${
              activeTraceStep === 2
                ? 'bg-[var(--accent-soft)]/80 border-[var(--ok)] is-active'
                : activeTraceStep && activeTraceStep > 2
                ? 'bg-[var(--paper-2)] border-[var(--line)] opacity-90'
                : 'bg-[var(--paper)]/60 border-[var(--line)]'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] uppercase font-bold text-[var(--muted)]">Stage 2: Security</span>
 <span className="text-[10px] text-[var(--accent)] bg-[var(--accent-soft)]/60 px-1.5 py-0.5 border border-[var(--accent)]">
                0.35 ms
              </span>
            </div>
            <h4 className="font-bold text-[var(--text)] text-xs">TLS Termination & ACME</h4>
            <p className="text-[11px] text-[var(--muted)] mt-1 leading-relaxed">
              Matches wildcard certificate (*.signalgate.mesh). Decrypts TLS 1.3 payload using ChaCha20-Poly1305.
            </p>
          </div>

          {/* Stage 3: Rate Limiting & Shield */}
          <div
 className={`p-3.5 border trace-stage ${
              activeTraceStep === 3
                ? 'bg-[var(--accent-soft)]/80 border-[var(--ok)] is-active'
                : activeTraceStep && activeTraceStep > 3
                ? 'bg-[var(--paper-2)] border-[var(--line)] opacity-90'
                : 'bg-[var(--paper)]/60 border-[var(--line)]'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] uppercase font-bold text-[var(--muted)]">Stage 3: Protection</span>
 <span className="text-[10px] text-[var(--accent)] bg-[var(--accent-soft)]/60 px-1.5 py-0.5 border border-[var(--accent)]">
                0.04 ms
              </span>
            </div>
            <h4 className="font-bold text-[var(--text)] text-xs">Rate Limiter & DDoS Shield</h4>
            <p className="text-[11px] text-[var(--muted)] mt-1 leading-relaxed">
              Token Bucket check (in-memory). Request evaluated against live bucket state. Status: <span className="text-[var(--accent)] font-bold">ALLOWED</span>
            </p>
          </div>

          {/* Stage 4: Multiplexing Router */}
          <div
 className={`p-3.5 border trace-stage ${
              activeTraceStep === 4
                ? 'bg-[var(--accent-soft)]/80 border-[var(--ok)] is-active'
                : activeTraceStep && activeTraceStep > 4
                ? 'bg-[var(--paper-2)] border-[var(--line)] opacity-90'
                : 'bg-[var(--paper)]/60 border-[var(--line)]'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] uppercase font-bold text-[var(--muted)]">Stage 4: Router</span>
 <span className="text-[10px] text-[var(--accent)] bg-[var(--accent-soft)]/60 px-1.5 py-0.5 border border-[var(--accent)]">
                0.12 ms
              </span>
            </div>
            <h4 className="font-bold text-[var(--text)] text-xs">Multiplexing Session Router</h4>
            <p className="text-[11px] text-[var(--muted)] mt-1 leading-relaxed">
              Lookups active session for subdomain 'cloud'. Allocates virtual <span className="text-[var(--accent)] font-bold">Stream ID #101</span>.
            </p>
          </div>

          {/* Stage 5: Encrypted Tunnel */}
          <div
 className={`p-3.5 border trace-stage ${
              activeTraceStep === 5
                ? 'bg-[var(--accent-soft)]/80 border-[var(--ok)] is-active'
                : activeTraceStep && activeTraceStep > 5
                ? 'bg-[var(--paper-2)] border-[var(--line)] opacity-90'
                : 'bg-[var(--paper)]/60 border-[var(--line)]'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] uppercase font-bold text-[var(--muted)]">Stage 5: Tunnel Wire</span>
 <span className="text-[10px] text-[var(--accent)] bg-[var(--accent-soft)]/60 px-1.5 py-0.5 border border-[var(--accent)]">
                STAGE
              </span>
            </div>
            <h4 className="font-bold text-[var(--text)] text-xs">QUIC/HTTP2 Tunnel (Framed)</h4>
            <p className="text-[11px] text-[var(--muted)] mt-1 leading-relaxed">
              Packs binary frame: [0x00000065][0x02 DATA][Len: 124B]. Transits NAT-bypassed socket over WAN.
            </p>
          </div>

          {/* Stage 6: Local Demux & Reverse Proxy */}
          <div
 className={`p-3.5 border trace-stage ${
              activeTraceStep === 6
                ? 'bg-[var(--accent-soft)]/80 border-[var(--ok)] is-active'
                : 'bg-[var(--paper)]/60 border-[var(--line)]'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] uppercase font-bold text-[var(--muted)]">Stage 6: Target</span>
 <span className="text-[10px] text-[var(--accent)] bg-[var(--accent-soft)]/60 px-1.5 py-0.5 border border-[var(--accent)]">
                3.8 ms
              </span>
            </div>
            <h4 className="font-bold text-[var(--text)] text-xs">Local Demux & Localhost Proxy</h4>
            <p className="text-[11px] text-[var(--muted)] mt-1 leading-relaxed">
              Local Agent demuxes Stream #101. Direct forward to <span className="text-[var(--text)] font-bold">127.0.0.1:8080</span>. HTTP 200 OK returned!
            </p>
          </div>
        </div>

        {/* Real-time Stage Log */}
        {activeTraceStep !== null && (
 <div className="bg-[var(--paper)] border border-[var(--line)] p-3 font-mono text-xs text-[var(--ink-2)] flex items-center justify-between">
            <div className="flex items-center gap-2">
 <span className="w-2 h-2 rounded-full bg-[var(--accent)]"></span>
              <span>
                {activeTraceStep === 1 && 'Ingress Listener: Step 1 - SNI parsed from the client hello.'}
                {activeTraceStep === 2 && 'TLS Engine: Step 2 - TLS handshake terminated, HTTP request decrypted.'}
                {activeTraceStep === 3 && 'Token Bucket: Step 3 - token deducted, request admitted.'}
                {activeTraceStep === 4 && 'Session Multiplexer: Step 4 - stream mapped to an active agent session.'}
                {activeTraceStep === 5 && 'Encrypted Tunnel: Step 5 - binary frame forwarded over the agent tunnel.'}
                {activeTraceStep === 6 && 'Local Agent: Step 6 - stream delivered to the local target port.'}
              </span>
            </div>
            <span className="text-[11px] text-[var(--accent)] font-bold">
              {activeTraceStep === 6 ? 'SUCCESS (200 OK)' : `STEP ${activeTraceStep} OF 6`}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
