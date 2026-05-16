import { useState, useEffect, useRef, useCallback } from "react";

// ─── Color & Design Tokens ───────────────────────────────────────────────────
const C = {
  bg: "#060d0a",
  bgPanel: "rgba(8,20,14,0.85)",
  bgCard: "rgba(10,26,18,0.7)",
  border: "rgba(32,180,100,0.18)",
  borderBright: "rgba(32,180,100,0.45)",
  green: "#14f081",
  greenDim: "#0fb85f",
  greenGlow: "rgba(20,240,129,0.18)",
  teal: "#00e5cc",
  tealDim: "#00b8a3",
  amber: "#f5a623",
  red: "#ff4757",
  blue: "#3a86ff",
  text: "#e8fff3",
  textMuted: "#6b9e7e",
  textDim: "#3a5e48",
};

// ─── Mock Data ────────────────────────────────────────────────────────────────
const INITIAL_ROBOT = {
  status: "Active",
  battery: 78,
  speed: 2.4,
  seedLevel: 62,
  moisture: 41,
  gps: true,
  temp: 29,
  humidity: 64,
  zone: "B-3",
  seedsToday: 4821,
  areaCovered: 2.3,
  efficiency: 94,
  labourReduced: 87,
  timeSaved: 6.2,
};

const AI_INSIGHTS = [
  { id: 1, type: "warning", icon: "💧", title: "Low Soil Moisture", msg: "Moisture below 35% detected in Zone B — irrigation recommended.", time: "2m ago" },
  { id: 2, type: "alert", icon: "🔋", title: "Battery Advisory", msg: "Recharge battery within 20 minutes to avoid interruption.", time: "5m ago" },
  { id: 3, type: "success", icon: "🌱", title: "Optimal Spacing", msg: "Seed spacing within ±1.2mm of target across all active rows.", time: "8m ago" },
  { id: 4, type: "danger", icon: "⚠️", title: "Obstacle Detected", msg: "Foreign object near Route 4, grid ref [7,3]. Auto-rerouting.", time: "11m ago" },
  { id: 5, type: "info", icon: "🛰️", title: "GPS Sync", msg: "GPS calibrated with 8 satellites. Position accuracy: ±0.3m.", time: "15m ago" },
];

const NOTIFICATIONS = [
  { id: 1, type: "warning", msg: "Battery at 78% — plan recharge soon", icon: "🔋" },
  { id: 2, type: "danger", msg: "Obstacle near Route 4 — rerouting", icon: "⚠️" },
  { id: 3, type: "info", msg: "Zone A-1 seeding complete", icon: "✅" },
];

const REPORTS = [
  { date: "May 15, 2026", area: "3.1 acre", seeds: 6240, efficiency: 96, duration: "4h 20m", status: "Completed" },
  { date: "May 14, 2026", area: "2.8 acre", seeds: 5620, efficiency: 93, duration: "3h 55m", status: "Completed" },
  { date: "May 13, 2026", area: "2.2 acre", seeds: 4410, efficiency: 91, duration: "3h 10m", status: "Completed" },
  { date: "May 12, 2026", area: "3.4 acre", seeds: 6890, efficiency: 97, duration: "4h 45m", status: "Completed" },
  { date: "May 11, 2026", area: "1.9 acre", seeds: 3820, efficiency: 89, duration: "2h 40m", status: "Partial" },
];

const SEED_WEEKLY = [820, 1240, 980, 1560, 1320, 900, 1180];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// ─── Field Grid Data ──────────────────────────────────────────────────────────
function makeField() {
  const rows = 10, cols = 14;
  const field = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      let type = "pending";
      if (idx < 60) type = "seeded";
      else if (idx < 70) type = "active";
      if ((r === 4 && c === 7) || (r === 7 && c === 3)) type = "obstacle";
      row.push({ type, moisture: Math.floor(30 + Math.random() * 50) });
    }
    field.push(row);
  }
  return field;
}

// ─── Utility Components ───────────────────────────────────────────────────────
const GlowDot = ({ color = C.green, size = 8 }) => (
  <span style={{
    display: "inline-block", width: size, height: size, borderRadius: "50%",
    background: color, boxShadow: `0 0 8px ${color}, 0 0 20px ${color}40`,
    animation: "pulse 2s ease-in-out infinite",
  }} />
);

const StatCard = ({ label, value, unit, icon, color = C.green, trend }) => (
  <div style={{
    background: C.bgCard, border: `1px solid ${C.border}`,
    borderRadius: 16, padding: "20px 22px", position: "relative", overflow: "hidden",
    transition: "border-color 0.3s, transform 0.2s",
    cursor: "default",
  }}
    onMouseEnter={e => { e.currentTarget.style.borderColor = C.borderBright; e.currentTarget.style.transform = "translateY(-2px)"; }}
    onMouseLeave={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.transform = "translateY(0)"; }}
  >
    <div style={{ position: "absolute", top: 0, right: 0, width: 80, height: 80, background: `radial-gradient(circle at 80% 20%, ${color}15, transparent 70%)`, borderRadius: 16 }} />
    <div style={{ fontSize: 22, marginBottom: 8 }}>{icon}</div>
    <div style={{ fontSize: 28, fontWeight: 700, color, fontFamily: "'Courier New', monospace", letterSpacing: -1 }}>
      {value}<span style={{ fontSize: 13, color: C.textMuted, fontWeight: 400, marginLeft: 3 }}>{unit}</span>
    </div>
    <div style={{ fontSize: 12, color: C.textMuted, marginTop: 4, textTransform: "uppercase", letterSpacing: 1 }}>{label}</div>
    {trend && <div style={{ fontSize: 11, color: trend > 0 ? C.green : C.red, marginTop: 6 }}>{trend > 0 ? "▲" : "▼"} {Math.abs(trend)}% vs yesterday</div>}
  </div>
);

const CircleProgress = ({ value, max = 100, size = 90, color = C.green, label, unit = "%" }) => {
  const r = (size - 12) / 2, circ = 2 * Math.PI * r;
  const pct = Math.min(value / max, 1);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`${color}20`} strokeWidth={8} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color}
          strokeWidth={8} strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={circ * (1 - pct)}
          style={{ filter: `drop-shadow(0 0 6px ${color})`, transition: "stroke-dashoffset 1.5s ease" }} />
      </svg>
      <div style={{ marginTop: -size / 2 - 3, textAlign: "center", position: "relative", zIndex: 1 }}>
        <div style={{ fontSize: 20, fontWeight: 700, color, fontFamily: "'Courier New', monospace" }}>{value}{unit}</div>
      </div>
      <div style={{ fontSize: 11, color: C.textMuted, textTransform: "uppercase", letterSpacing: 1, marginTop: size / 2 - 12 }}>{label}</div>
    </div>
  );
};

const InsightCard = ({ item }) => {
  const colors = { warning: C.amber, alert: C.red, success: C.green, danger: C.red, info: C.blue };
  const color = colors[item.type] || C.green;
  return (
    <div style={{
      background: `linear-gradient(135deg, ${color}08, transparent)`,
      border: `1px solid ${color}30`, borderLeft: `3px solid ${color}`,
      borderRadius: 12, padding: "14px 16px", marginBottom: 10,
      transition: "transform 0.2s",
    }}
      onMouseEnter={e => e.currentTarget.style.transform = "translateX(4px)"}
      onMouseLeave={e => e.currentTarget.style.transform = "translateX(0)"}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
          <span style={{ fontSize: 18 }}>{item.icon}</span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: C.text, marginBottom: 3 }}>{item.title}</div>
            <div style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.5 }}>{item.msg}</div>
          </div>
        </div>
        <div style={{ fontSize: 10, color: C.textDim, whiteSpace: "nowrap", marginLeft: 8 }}>{item.time}</div>
      </div>
    </div>
  );
};

// ─── Mini Bar Chart ───────────────────────────────────────────────────────────
const BarChart = ({ data, labels, color = C.green }) => {
  const max = Math.max(...data);
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 80, padding: "0 4px" }}>
      {data.map((v, i) => (
        <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
          <div style={{
            flex: 1, width: "100%", background: `linear-gradient(to top, ${color}, ${color}60)`,
            borderRadius: "4px 4px 0 0", minHeight: 4,
            height: `${(v / max) * 100}%`,
            boxShadow: `0 0 8px ${color}40`,
            transition: "height 0.8s ease",
          }} />
          <div style={{ fontSize: 9, color: C.textDim }}>{labels[i]}</div>
        </div>
      ))}
    </div>
  );
};

// ─── Field Map ────────────────────────────────────────────────────────────────
const FieldMap = ({ field, robotPos }) => {
  const cellColors = { seeded: "#14f08140", active: C.green, pending: "#0a1a12", obstacle: C.red };
  return (
    <div style={{ overflowX: "auto" }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(14, 1fr)", gap: 3, minWidth: 280 }}>
        {field.map((row, r) => row.map((cell, c) => {
          const isRobot = r === robotPos.r && c === robotPos.c;
          return (
            <div key={`${r}-${c}`} style={{
              height: 22, borderRadius: 4,
              background: isRobot ? C.teal : cellColors[cell.type],
              border: isRobot ? `1px solid ${C.teal}` : cell.type === "active" ? `1px solid ${C.green}` : "1px solid transparent",
              boxShadow: isRobot ? `0 0 12px ${C.teal}` : cell.type === "active" ? `0 0 6px ${C.green}40` : "none",
              transition: "background 0.5s, box-shadow 0.5s",
              position: "relative",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              {isRobot && <span style={{ fontSize: 10 }}>🤖</span>}
              {cell.type === "obstacle" && !isRobot && <span style={{ fontSize: 9 }}>⚠</span>}
            </div>
          );
        }))}
      </div>
      <div style={{ display: "flex", gap: 16, marginTop: 12, flexWrap: "wrap" }}>
        {[["Seeded", "#14f08140"], ["Active", C.green], ["Pending", "#0a1a12"], ["Obstacle", C.red], ["Robot", C.teal]].map(([l, c]) => (
          <div key={l} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: C.textMuted }}>
            <div style={{ width: 12, height: 12, borderRadius: 3, background: c, border: `1px solid ${c}80` }} />
            {l}
          </div>
        ))}
      </div>
    </div>
  );
};

// ─── Weather Widget ───────────────────────────────────────────────────────────
const WeatherWidget = ({ temp, humidity }) => {
  const conditions = [
    { label: "Temperature", value: `${temp}°C`, icon: "🌡️", color: C.amber },
    { label: "Humidity", value: `${humidity}%`, icon: "💧", color: C.blue },
    { label: "Wind Speed", value: "12 km/h", icon: "💨", color: C.teal },
    { label: "Rainfall", value: "Low", icon: "🌦️", color: C.green },
  ];
  return (
    <div>
      <div style={{ fontSize: 32, fontWeight: 700, color: C.green, fontFamily: "'Courier New', monospace", marginBottom: 4 }}>
        {temp}°C
      </div>
      <div style={{ fontSize: 13, color: C.textMuted, marginBottom: 16 }}>Partly Cloudy · Farming Conditions: <span style={{ color: C.green }}>Optimal</span></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {conditions.map(c => (
          <div key={c.label} style={{ background: `${c.color}10`, border: `1px solid ${c.color}25`, borderRadius: 10, padding: "10px 12px" }}>
            <div style={{ fontSize: 16 }}>{c.icon}</div>
            <div style={{ fontSize: 16, fontWeight: 600, color: c.color }}>{c.value}</div>
            <div style={{ fontSize: 10, color: C.textMuted, marginTop: 2 }}>{c.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ─── Moisture Heatmap ─────────────────────────────────────────────────────────
const MoistureMap = ({ field }) => (
  <div style={{ display: "grid", gridTemplateColumns: "repeat(14, 1fr)", gap: 2 }}>
    {field.map((row, r) => row.map((cell, c) => {
      const m = cell.moisture;
      const green = Math.floor((m / 80) * 200);
      const bg = `rgb(0, ${green + 30}, ${Math.floor(green / 3)})`;
      return (
        <div key={`m-${r}-${c}`} title={`Zone ${r}-${c}: ${m}%`} style={{
          height: 18, borderRadius: 3, background: bg, opacity: 0.7 + (m / 80) * 0.3,
          transition: "background 1s",
        }} />
      );
    }))}
  </div>
);

// ─── Sidebar ──────────────────────────────────────────────────────────────────
const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: "⬡" },
  { id: "robot", label: "Robot Monitor", icon: "🤖" },
  { id: "analytics", label: "Field Analytics", icon: "📊" },
  { id: "ai", label: "AI Insights", icon: "🧠" },
  { id: "simulation", label: "Simulation", icon: "🎮" },
  { id: "reports", label: "Reports", icon: "📋" },
  { id: "settings", label: "Settings", icon: "⚙️" },
];

const Sidebar = ({ active, setActive, collapsed, setCollapsed }) => (
  <aside style={{
    width: collapsed ? 64 : 220, minHeight: "100vh", flexShrink: 0,
    background: "linear-gradient(180deg, rgba(8,20,14,0.97) 0%, rgba(4,12,8,0.99) 100%)",
    borderRight: `1px solid ${C.border}`, transition: "width 0.3s ease",
    display: "flex", flexDirection: "column", position: "relative", zIndex: 10,
  }}>
    <div style={{ padding: collapsed ? "24px 16px" : "24px 20px", borderBottom: `1px solid ${C.border}`, cursor: "pointer" }}
      onClick={() => setCollapsed(!collapsed)}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 10,
          background: `linear-gradient(135deg, ${C.green}, ${C.teal})`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 18, flexShrink: 0, boxShadow: `0 0 20px ${C.greenGlow}`,
        }}>🌱</div>
        {!collapsed && (
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: C.text, letterSpacing: 0.5 }}>SeedBot</div>
            <div style={{ fontSize: 10, color: C.greenDim, letterSpacing: 2, textTransform: "uppercase" }}>AI Farming</div>
          </div>
        )}
      </div>
    </div>

    <nav style={{ flex: 1, padding: "16px 10px" }}>
      {NAV_ITEMS.map(item => (
        <div key={item.id} onClick={() => setActive(item.id)}
          title={collapsed ? item.label : ""}
          style={{
            display: "flex", alignItems: "center", gap: 12,
            padding: collapsed ? "12px 14px" : "11px 14px",
            borderRadius: 10, marginBottom: 4, cursor: "pointer",
            background: active === item.id ? `${C.green}18` : "transparent",
            border: `1px solid ${active === item.id ? C.green + "40" : "transparent"}`,
            color: active === item.id ? C.green : C.textMuted,
            transition: "all 0.2s",
            boxShadow: active === item.id ? `inset 0 0 20px ${C.greenGlow}` : "none",
          }}
          onMouseEnter={e => { if (active !== item.id) { e.currentTarget.style.background = `${C.green}0a`; e.currentTarget.style.color = C.text; } }}
          onMouseLeave={e => { if (active !== item.id) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = C.textMuted; } }}
        >
          <span style={{ fontSize: 18, flexShrink: 0 }}>{item.icon}</span>
          {!collapsed && <span style={{ fontSize: 13, fontWeight: active === item.id ? 600 : 400 }}>{item.label}</span>}
          {!collapsed && active === item.id && <div style={{ marginLeft: "auto", width: 6, height: 6, borderRadius: "50%", background: C.green, boxShadow: `0 0 8px ${C.green}` }} />}
        </div>
      ))}
    </nav>

    <div style={{ padding: collapsed ? "16px 10px" : "16px 14px", borderTop: `1px solid ${C.border}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 34, height: 34, borderRadius: "50%", background: `linear-gradient(135deg, ${C.green}60, ${C.teal}60)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0 }}>👨‍🌾</div>
        {!collapsed && (
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: C.text }}>Arjun Reddy</div>
            <div style={{ fontSize: 10, color: C.textMuted }}>Farm Manager</div>
          </div>
        )}
      </div>
    </div>
  </aside>
);

// ─── Top Navbar ───────────────────────────────────────────────────────────────
const Navbar = ({ robot, showNotifs, setShowNotifs }) => (
  <header style={{
    height: 60, background: "rgba(6,13,10,0.9)", backdropFilter: "blur(20px)",
    borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center",
    padding: "0 24px", gap: 16, position: "sticky", top: 0, zIndex: 100,
  }}>
    <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <GlowDot color={C.green} size={8} />
        <span style={{ fontSize: 12, color: C.green, fontWeight: 600 }}>LIVE</span>
      </div>
      <div style={{ width: 1, height: 20, background: C.border }} />
      <span style={{ fontSize: 12, color: C.textMuted }}>Robot Status: <span style={{ color: C.green }}>{robot.status}</span></span>
      <div style={{ width: 1, height: 20, background: C.border }} />
      <span style={{ fontSize: 12, color: C.textMuted }}>Zone <span style={{ color: C.teal }}>{robot.zone}</span></span>
    </div>

    <div style={{ display: "flex", alignItems: "center", gap: 8, background: `${C.amber}15`, border: `1px solid ${C.amber}30`, borderRadius: 8, padding: "5px 12px" }}>
      <span style={{ fontSize: 12 }}>🌤️</span>
      <span style={{ fontSize: 12, color: C.amber }}>{robot.temp}°C · {robot.humidity}% RH</span>
    </div>

    <div style={{ position: "relative" }}>
      <div onClick={() => setShowNotifs(!showNotifs)} style={{
        width: 38, height: 38, borderRadius: 10, background: `${C.green}12`,
        border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center",
        cursor: "pointer", transition: "background 0.2s",
      }}>
        <span style={{ fontSize: 16 }}>🔔</span>
        <div style={{ position: "absolute", top: 6, right: 6, width: 8, height: 8, borderRadius: "50%", background: C.red, boxShadow: `0 0 6px ${C.red}` }} />
      </div>
      {showNotifs && (
        <div style={{
          position: "absolute", right: 0, top: 46, width: 300,
          background: "rgba(8,22,14,0.97)", border: `1px solid ${C.border}`,
          borderRadius: 12, padding: 12, zIndex: 200, backdropFilter: "blur(20px)",
        }}>
          <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1 }}>Notifications</div>
          {NOTIFICATIONS.map(n => (
            <div key={n.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 0", borderBottom: `1px solid ${C.border}` }}>
              <span style={{ fontSize: 16 }}>{n.icon}</span>
              <span style={{ fontSize: 12, color: C.text }}>{n.msg}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  </header>
);

// ─── PAGES ────────────────────────────────────────────────────────────────────

// Landing Page
const LandingPage = ({ onLaunch }) => {
  const [count1, setCount1] = useState(0);
  const [count2, setCount2] = useState(0);
  const [count3, setCount3] = useState(0);

  useEffect(() => {
    const animate = (setter, target, duration) => {
      let start = 0;
      const step = target / (duration / 50);
      const timer = setInterval(() => {
        start = Math.min(start + step, target);
        setter(Math.floor(start));
        if (start >= target) clearInterval(timer);
      }, 50);
    };
    const t = setTimeout(() => {
      animate(setCount1, 12400, 2000);
      animate(setCount2, 94, 1500);
      animate(setCount3, 870, 1800);
    }, 500);
    return () => clearTimeout(t);
  }, []);

  return (
    <div style={{ minHeight: "100vh", background: C.bg, overflowX: "hidden" }}>
      {/* Animated BG */}
      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0 }}>
        <div style={{ position: "absolute", top: "10%", left: "20%", width: 400, height: 400, borderRadius: "50%", background: `radial-gradient(circle, ${C.green}08, transparent 70%)`, animation: "float 8s ease-in-out infinite" }} />
        <div style={{ position: "absolute", bottom: "20%", right: "15%", width: 300, height: 300, borderRadius: "50%", background: `radial-gradient(circle, ${C.teal}06, transparent 70%)`, animation: "float 10s ease-in-out infinite reverse" }} />
        <div style={{ position: "absolute", top: "50%", left: "5%", width: 200, height: 200, borderRadius: "50%", background: `radial-gradient(circle, ${C.green}04, transparent 70%)`, animation: "float 12s ease-in-out infinite" }} />
        {/* Grid overlay */}
        <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.04 }}>
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke={C.green} strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
      </div>

      {/* Hero */}
      <div style={{ position: "relative", zIndex: 1, padding: "0 5%", minHeight: "100vh", display: "flex", flexDirection: "column" }}>
        {/* Nav */}
        <nav style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "24px 0", borderBottom: `1px solid ${C.border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: `linear-gradient(135deg, ${C.green}, ${C.teal})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, boxShadow: `0 0 24px ${C.greenGlow}` }}>🌱</div>
            <div>
              <span style={{ fontSize: 20, fontWeight: 800, color: C.text, letterSpacing: -0.5 }}>SeedBot</span>
              <span style={{ fontSize: 11, color: C.greenDim, marginLeft: 8, letterSpacing: 2, textTransform: "uppercase" }}>Platform</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {["Features", "Analytics", "About"].map(l => (
              <div key={l} style={{ padding: "8px 16px", borderRadius: 8, fontSize: 13, color: C.textMuted, cursor: "pointer", transition: "color 0.2s" }}
                onMouseEnter={e => e.currentTarget.style.color = C.text}
                onMouseLeave={e => e.currentTarget.style.color = C.textMuted}
              >{l}</div>
            ))}
            <div onClick={onLaunch} style={{
              padding: "8px 20px", borderRadius: 8, fontSize: 13, fontWeight: 600,
              background: `linear-gradient(135deg, ${C.green}, ${C.teal})`, color: "#060d0a",
              cursor: "pointer", transition: "opacity 0.2s", boxShadow: `0 0 20px ${C.greenGlow}`,
            }}>Launch App</div>
          </div>
        </nav>

        {/* Hero Content */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "60px 0 40px" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: `${C.green}12`, border: `1px solid ${C.green}30`, borderRadius: 50, padding: "6px 18px", fontSize: 12, color: C.green, marginBottom: 32, letterSpacing: 1 }}>
            <GlowDot size={6} /> AI-Powered Agricultural Automation
          </div>

          <h1 style={{ fontSize: "clamp(36px, 6vw, 72px)", fontWeight: 900, color: C.text, lineHeight: 1.1, marginBottom: 24, maxWidth: 900, letterSpacing: -2 }}>
            Smart Farming Powered by{" "}
            <span style={{ background: `linear-gradient(135deg, ${C.green}, ${C.teal})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              AI, IoT & Robotics
            </span>
          </h1>

          <p style={{ fontSize: "clamp(14px, 2vw, 18px)", color: C.textMuted, maxWidth: 600, lineHeight: 1.7, marginBottom: 40 }}>
            SeedBot autonomously plants, monitors, and optimizes your fields with millimeter precision. Reduce labor costs by 87% while increasing crop yield.
          </p>

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", marginBottom: 80 }}>
            <div onClick={onLaunch} style={{
              padding: "14px 32px", borderRadius: 12, fontSize: 15, fontWeight: 700,
              background: `linear-gradient(135deg, ${C.green}, ${C.teal})`, color: "#060d0a",
              cursor: "pointer", boxShadow: `0 0 40px ${C.greenGlow}, 0 4px 20px rgba(0,0,0,0.4)`,
              transition: "transform 0.2s, box-shadow 0.2s",
            }}
              onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = `0 0 60px ${C.greenGlow}, 0 8px 30px rgba(0,0,0,0.4)`; }}
              onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = `0 0 40px ${C.greenGlow}, 0 4px 20px rgba(0,0,0,0.4)`; }}
            >🚀 Launch Dashboard</div>
            <div style={{
              padding: "14px 32px", borderRadius: 12, fontSize: 15, fontWeight: 600,
              background: "transparent", color: C.green, border: `1px solid ${C.green}50`,
              cursor: "pointer", transition: "all 0.2s",
            }}
              onMouseEnter={e => { e.currentTarget.style.background = `${C.green}12`; }}
              onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}
            >🎮 View Simulation</div>
            <div style={{
              padding: "14px 32px", borderRadius: 12, fontSize: 15, fontWeight: 600,
              background: "transparent", color: C.teal, border: `1px solid ${C.teal}50`,
              cursor: "pointer", transition: "all 0.2s",
            }}
              onMouseEnter={e => { e.currentTarget.style.background = `${C.teal}12`; }}
              onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}
            >🔬 Explore Features</div>
          </div>

          {/* 3D-style Robot SVG */}
          <div style={{ position: "relative", marginBottom: 60 }}>
            <div style={{ position: "absolute", inset: -40, background: `radial-gradient(ellipse, ${C.green}12 0%, transparent 70%)`, borderRadius: "50%", animation: "pulse 3s ease-in-out infinite" }} />
            <svg width="220" height="200" viewBox="0 0 220 200" style={{ filter: `drop-shadow(0 0 30px ${C.green}60)`, animation: "float 4s ease-in-out infinite" }}>
              {/* Body */}
              <rect x="70" y="80" width="80" height="70" rx="8" fill={`${C.green}20`} stroke={C.green} strokeWidth="1.5" />
              {/* Head */}
              <rect x="80" y="45" width="60" height="40" rx="6" fill={`${C.green}25`} stroke={C.green} strokeWidth="1.5" />
              {/* Eyes */}
              <circle cx="97" cy="62" r="8" fill={`${C.teal}40`} stroke={C.teal} strokeWidth="1" />
              <circle cx="123" cy="62" r="8" fill={`${C.teal}40`} stroke={C.teal} strokeWidth="1" />
              <circle cx="97" cy="62" r="4" fill={C.teal} />
              <circle cx="123" cy="62" r="4" fill={C.teal} />
              {/* Mouth */}
              <rect x="96" y="76" width="28" height="3" rx="1.5" fill={C.greenDim} />
              {/* Arms */}
              <rect x="36" y="85" width="34" height="12" rx="6" fill={`${C.green}20`} stroke={C.green} strokeWidth="1.2" />
              <rect x="150" y="85" width="34" height="12" rx="6" fill={`${C.green}20`} stroke={C.green} strokeWidth="1.2" />
              {/* Wheels */}
              <ellipse cx="88" cy="158" rx="18" ry="10" fill={`${C.green}15`} stroke={C.green} strokeWidth="1.2" />
              <ellipse cx="132" cy="158" rx="18" ry="10" fill={`${C.green}15`} stroke={C.green} strokeWidth="1.2" />
              {/* Seed dispenser */}
              <circle cx="110" cy="150" r="14" fill={`${C.teal}25`} stroke={C.teal} strokeWidth="1.5" />
              <text x="110" y="154" textAnchor="middle" fontSize="14" fill={C.teal}>🌱</text>
              {/* Antenna */}
              <line x1="110" y1="45" x2="110" y2="28" stroke={C.green} strokeWidth="1.5" />
              <circle cx="110" cy="24" r="5" fill={C.green} style={{ animation: "pulse 1.5s ease-in-out infinite" }} />
              {/* Signal rings */}
              <circle cx="110" cy="24" r="10" fill="none" stroke={`${C.green}60`} strokeWidth="1" style={{ animation: "ping 2s ease-out infinite" }} />
              <circle cx="110" cy="24" r="16" fill="none" stroke={`${C.green}30`} strokeWidth="1" style={{ animation: "ping 2s ease-out infinite 0.5s" }} />
            </svg>
          </div>

          {/* Stats */}
          <div style={{ display: "flex", gap: 32, flexWrap: "wrap", justifyContent: "center" }}>
            {[
              { value: count1.toLocaleString(), label: "Seeds Planted Today", color: C.green },
              { value: count2 + "%", label: "Average Efficiency", color: C.teal },
              { value: count3 + " acre", label: "Total Area Covered", color: C.amber },
            ].map(s => (
              <div key={s.label} style={{ textAlign: "center" }}>
                <div style={{ fontSize: 36, fontWeight: 800, color: s.color, fontFamily: "'Courier New', monospace" }}>{s.value}</div>
                <div style={{ fontSize: 12, color: C.textMuted, marginTop: 4 }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Features */}
        <section style={{ padding: "60px 0", borderTop: `1px solid ${C.border}` }}>
          <div style={{ textAlign: "center", marginBottom: 48 }}>
            <div style={{ fontSize: 12, color: C.green, textTransform: "uppercase", letterSpacing: 3, marginBottom: 12 }}>Capabilities</div>
            <h2 style={{ fontSize: 36, fontWeight: 800, color: C.text, margin: 0 }}>Built for Modern Farmers</h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 20 }}>
            {[
              { icon: "🤖", title: "Autonomous Navigation", desc: "GPS-guided precision movement with real-time obstacle avoidance and route optimization." },
              { icon: "🧠", title: "AI Intelligence", desc: "Machine learning models analyze soil data, weather patterns, and crop requirements continuously." },
              { icon: "📡", title: "IoT Sensor Network", desc: "Distributed sensor mesh monitors soil moisture, pH, temperature and humidity across the field." },
              { icon: "📊", title: "Smart Analytics", desc: "Real-time dashboards with predictive insights, efficiency metrics, and sustainability tracking." },
              { icon: "☁️", title: "Cloud Connected", desc: "All data synced to the cloud for remote monitoring, historical analysis, and multi-farm management." },
              { icon: "🔋", title: "Long Battery Life", desc: "Advanced power management with solar charging capability and smart power distribution." },
            ].map(f => (
              <div key={f.title} style={{
                background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16,
                padding: "28px 24px", transition: "all 0.3s",
              }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = C.borderBright; e.currentTarget.style.background = `${C.green}06`; e.currentTarget.style.transform = "translateY(-4px)"; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.background = C.bgCard; e.currentTarget.style.transform = "translateY(0)"; }}
              >
                <div style={{ fontSize: 32, marginBottom: 14 }}>{f.icon}</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: C.text, marginBottom: 8 }}>{f.title}</div>
                <div style={{ fontSize: 13, color: C.textMuted, lineHeight: 1.6 }}>{f.desc}</div>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <div style={{ textAlign: "center", padding: "60px 0 80px", borderTop: `1px solid ${C.border}` }}>
          <h2 style={{ fontSize: 40, fontWeight: 800, color: C.text, marginBottom: 16 }}>Ready to Transform Your Farm?</h2>
          <p style={{ color: C.textMuted, marginBottom: 32, fontSize: 16 }}>Join 500+ progressive farmers using SeedBot across India</p>
          <div onClick={onLaunch} style={{
            display: "inline-block", padding: "16px 48px", borderRadius: 14, fontSize: 16, fontWeight: 700,
            background: `linear-gradient(135deg, ${C.green}, ${C.teal})`, color: "#060d0a",
            cursor: "pointer", boxShadow: `0 0 60px ${C.greenGlow}`,
            transition: "transform 0.2s",
          }}
            onMouseEnter={e => e.currentTarget.style.transform = "scale(1.05)"}
            onMouseLeave={e => e.currentTarget.style.transform = "scale(1)"}
          >Launch Dashboard →</div>
        </div>
      </div>
    </div>
  );
};

// Main Dashboard
const DashboardPage = ({ robot }) => (
  <div>
    <div style={{ marginBottom: 28 }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, color: C.text, margin: 0 }}>Mission Control</h1>
      <p style={{ color: C.textMuted, fontSize: 13, marginTop: 4 }}>Real-time overview · Session #28 · May 16, 2026</p>
    </div>

    {/* Key Stats */}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 14, marginBottom: 24 }}>
      <StatCard label="Seeds Planted" value={robot.seedsToday.toLocaleString()} unit="" icon="🌱" color={C.green} trend={12} />
      <StatCard label="Area Covered" value={robot.areaCovered} unit="acre" icon="🗺️" color={C.teal} trend={8} />
      <StatCard label="Efficiency" value={robot.efficiency} unit="%" icon="⚡" color={C.amber} trend={3} />
      <StatCard label="Labour Saved" value={robot.labourReduced} unit="%" icon="👥" color={C.blue} />
      <StatCard label="Time Saved" value={robot.timeSaved} unit="hrs" icon="⏱️" color={C.green} trend={5} />
    </div>

    {/* Middle Row */}
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
      {/* Field Map */}
      <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: C.text }}>Live Field Map</div>
            <div style={{ fontSize: 11, color: C.textMuted, marginTop: 2 }}>Zone {robot.zone} · Real-time tracking</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, background: `${C.green}15`, padding: "4px 10px", borderRadius: 6 }}>
            <GlowDot size={6} />
            <span style={{ fontSize: 11, color: C.green }}>Live</span>
          </div>
        </div>
        <FieldMap field={makeField()} robotPos={{ r: 3, c: 9 }} />
      </div>

      {/* Robot Gauges */}
      <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 16 }}>Robot Vitals</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, justifyItems: "center" }}>
          <CircleProgress value={robot.battery} label="Battery" color={robot.battery > 50 ? C.green : C.amber} />
          <CircleProgress value={robot.seedLevel} label="Seeds" color={C.teal} />
          <CircleProgress value={robot.moisture} label="Moisture" color={C.blue} />
        </div>
        <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 8 }}>
          {[
            { label: "Speed", value: `${robot.speed} m/s`, icon: "💨", color: C.green },
            { label: "GPS", value: robot.gps ? "Connected (8 sats)" : "Offline", icon: "🛰️", color: robot.gps ? C.green : C.red },
            { label: "Status", value: robot.status, icon: "🤖", color: C.green },
          ].map(m => (
            <div key={m.label} style={{ display: "flex", justifyContent: "space-between", padding: "8px 12px", background: `${m.color}08`, border: `1px solid ${m.color}20`, borderRadius: 8 }}>
              <span style={{ fontSize: 12, color: C.textMuted }}>{m.icon} {m.label}</span>
              <span style={{ fontSize: 12, fontWeight: 600, color: m.color }}>{m.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>

    {/* Bottom Row */}
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16 }}>
      {/* Weekly Chart */}
      <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 4 }}>Seeds This Week</div>
        <div style={{ fontSize: 24, fontWeight: 800, color: C.green, fontFamily: "'Courier New', monospace", marginBottom: 12 }}>8,000+</div>
        <BarChart data={SEED_WEEKLY} labels={DAYS} color={C.green} />
      </div>

      {/* AI Insights preview */}
      <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 14 }}>🧠 AI Alerts</div>
        {AI_INSIGHTS.slice(0, 3).map(i => <InsightCard key={i.id} item={i} />)}
      </div>

      {/* Weather */}
      <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 14 }}>🌤️ Weather Intelligence</div>
        <WeatherWidget temp={robot.temp} humidity={robot.humidity} />
      </div>
    </div>
  </div>
);

// Robot Monitor Page
const RobotPage = ({ robot }) => (
  <div>
    <div style={{ marginBottom: 28 }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, color: C.text, margin: 0 }}>Robot Monitoring</h1>
      <p style={{ color: C.textMuted, fontSize: 13, marginTop: 4 }}>Live telemetry · SeedBot Unit #1 · SB-2024-IN-01</p>
    </div>

    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>
      {/* Status Panel */}
      <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: `${C.green}15`, border: `1px solid ${C.green}40`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, boxShadow: `0 0 20px ${C.greenGlow}` }}>🤖</div>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700, color: C.text }}>SeedBot Unit #1</div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
              <GlowDot color={C.green} size={8} />
              <span style={{ fontSize: 13, color: C.green, fontWeight: 600 }}>{robot.status}</span>
            </div>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {[
            { label: "Battery", value: `${robot.battery}%`, icon: "🔋", color: robot.battery > 50 ? C.green : C.amber },
            { label: "Speed", value: `${robot.speed} m/s`, icon: "⚡", color: C.teal },
            { label: "Seed Level", value: `${robot.seedLevel}%`, icon: "🌱", color: C.green },
            { label: "GPS Sats", value: "8 / 12", icon: "🛰️", color: C.blue },
            { label: "Temp", value: `${robot.temp}°C`, icon: "🌡️", color: C.amber },
            { label: "Humidity", value: `${robot.humidity}%`, icon: "💧", color: C.blue },
            { label: "Zone", value: robot.zone, icon: "📍", color: C.teal },
            { label: "Route", value: "Route 4", icon: "🛤️", color: C.green },
          ].map(m => (
            <div key={m.label} style={{ background: `${m.color}08`, border: `1px solid ${m.color}20`, borderRadius: 10, padding: "12px 14px" }}>
              <div style={{ fontSize: 16 }}>{m.icon}</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: m.color, fontFamily: "'Courier New', monospace" }}>{m.value}</div>
              <div style={{ fontSize: 10, color: C.textMuted, marginTop: 2, textTransform: "uppercase" }}>{m.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Circular Gauges */}
      <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 24 }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 24 }}>Performance Gauges</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, justifyItems: "center" }}>
          <CircleProgress value={robot.battery} label="Battery %" size={110} color={robot.battery > 50 ? C.green : C.amber} />
          <CircleProgress value={robot.efficiency} label="Efficiency" size={110} color={C.teal} />
          <CircleProgress value={robot.seedLevel} label="Seed Level" size={110} color={C.green} />
          <CircleProgress value={robot.moisture} label="Soil Moisture" size={110} color={C.blue} />
        </div>
      </div>
    </div>

    {/* Field Map Full */}
    <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 24 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>Live Field View</div>
          <div style={{ fontSize: 12, color: C.textMuted, marginTop: 2 }}>Robot location updating in real-time</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {["Normal", "Moisture", "Zones"].map((v, i) => (
            <div key={v} style={{ padding: "5px 12px", borderRadius: 6, fontSize: 12, cursor: "pointer", background: i === 0 ? `${C.green}20` : "transparent", border: `1px solid ${i === 0 ? C.green + "50" : C.border}`, color: i === 0 ? C.green : C.textMuted }}>{v}</div>
          ))}
        </div>
      </div>
      <FieldMap field={makeField()} robotPos={{ r: 3, c: 9 }} />
    </div>
  </div>
);

// Analytics Page
const AnalyticsPage = ({ robot }) => (
  <div>
    <div style={{ marginBottom: 28 }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, color: C.text, margin: 0 }}>Field Analytics</h1>
      <p style={{ color: C.textMuted, fontSize: 13, marginTop: 4 }}>Performance metrics · May 2026 season</p>
    </div>

    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 24 }}>
      <StatCard label="Seeds Today" value={robot.seedsToday.toLocaleString()} unit="" icon="🌱" color={C.green} trend={12} />
      <StatCard label="Area Covered" value={robot.areaCovered} unit="acre" icon="🗺️" color={C.teal} trend={8} />
      <StatCard label="Efficiency" value={robot.efficiency} unit="%" icon="⚡" color={C.amber} trend={3} />
      <StatCard label="Crop Coverage" value="94" unit="%" icon="🌾" color={C.blue} trend={6} />
    </div>

    <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16, marginBottom: 16 }}>
      {/* Weekly trend */}
      <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 24 }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 6 }}>Weekly Seed Output</div>
        <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 20 }}>Total: 8,000 seeds across 7 days</div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 140 }}>
          {SEED_WEEKLY.map((v, i) => {
            const max = Math.max(...SEED_WEEKLY);
            return (
              <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                <div style={{ fontSize: 10, color: C.textMuted }}>{v}</div>
                <div style={{
                  width: "100%", background: `linear-gradient(to top, ${C.green}, ${C.teal}80)`,
                  borderRadius: "6px 6px 0 0", height: `${(v / max) * 100}px`,
                  boxShadow: `0 0 12px ${C.green}40`, transition: "height 1s ease",
                }} />
                <div style={{ fontSize: 11, color: C.textDim }}>{DAYS[i]}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sustainability */}
      <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 24 }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 20 }}>♻️ Sustainability</div>
        {[
          { label: "Water Saved", value: 68, unit: "%", color: C.blue },
          { label: "Labour Reduced", value: 87, unit: "%", color: C.green },
          { label: "Seed Wastage ↓", value: 92, unit: "%", color: C.teal },
          { label: "Productivity ↑", value: 34, unit: "%", color: C.amber },
        ].map(m => (
          <div key={m.label} style={{ marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
              <span style={{ fontSize: 12, color: C.textMuted }}>{m.label}</span>
              <span style={{ fontSize: 12, fontWeight: 700, color: m.color }}>{m.value}{m.unit}</span>
            </div>
            <div style={{ height: 6, background: `${m.color}20`, borderRadius: 3, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${m.value}%`, background: `linear-gradient(to right, ${m.color}, ${m.color}80)`, borderRadius: 3, boxShadow: `0 0 8px ${m.color}60`, transition: "width 1.5s ease" }} />
            </div>
          </div>
        ))}
      </div>
    </div>

    {/* Moisture Heatmap */}
    <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 24 }}>
      <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 6 }}>Soil Moisture Heatmap</div>
      <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 16 }}>Wet (dark green) to Dry (light) distribution across field</div>
      <MoistureMap field={makeField()} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 16, marginTop: 12 }}>
        <span style={{ fontSize: 11, color: C.textMuted }}>Dry ← — → Wet</span>
      </div>
    </div>
  </div>
);

// AI Insights Page
const AIPage = () => (
  <div>
    <div style={{ marginBottom: 28 }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, color: C.text, margin: 0 }}>AI Insights</h1>
      <p style={{ color: C.textMuted, fontSize: 13, marginTop: 4 }}>Powered by SeedBot Intelligence Engine v3.2</p>
    </div>

    <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 20 }}>
      <div>
        <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 24, marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: `${C.teal}15`, border: `1px solid ${C.teal}30`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>🧠</div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>Active Recommendations</div>
              <div style={{ fontSize: 12, color: C.textMuted }}>5 insights · Updated 2 minutes ago</div>
            </div>
            <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6, background: `${C.green}15`, padding: "4px 10px", borderRadius: 6 }}>
              <GlowDot size={6} />
              <span style={{ fontSize: 11, color: C.green }}>Live</span>
            </div>
          </div>
          {AI_INSIGHTS.map(i => <InsightCard key={i.id} item={i} />)}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 16 }}>AI Confidence Score</div>
          <CircleProgress value={96} label="Model Accuracy" size={120} color={C.green} />
          <div style={{ marginTop: 20, fontSize: 12, color: C.textMuted, lineHeight: 1.6 }}>
            Model trained on 2.4M+ agricultural data points across 800+ Indian farms. Last retrained: May 10, 2026.
          </div>
        </div>

        <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 14 }}>Prediction Summary</div>
          {[
            { label: "Expected Yield", value: "+18%", color: C.green },
            { label: "Water Demand", value: "Normal", color: C.blue },
            { label: "Pest Risk", value: "Low", color: C.teal },
            { label: "Optimal Sow Time", value: "06:30 AM", color: C.amber },
          ].map(p => (
            <div key={p.label} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: `1px solid ${C.border}` }}>
              <span style={{ fontSize: 12, color: C.textMuted }}>{p.label}</span>
              <span style={{ fontSize: 12, fontWeight: 600, color: p.color }}>{p.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

// Simulation Page
const SimulationPage = () => {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(34);
  const [seeds, setSeeds] = useState(4821);
  const [field, setField] = useState(makeField());

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setProgress(p => Math.min(p + 0.3, 100));
      setSeeds(s => s + Math.floor(Math.random() * 5));
    }, 200);
    return () => clearInterval(timer);
  }, [running]);

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: C.text, margin: 0 }}>Simulation Mode</h1>
        <p style={{ color: C.textMuted, fontSize: 13, marginTop: 4 }}>Interactive field simulation with real-time seed tracking</p>
      </div>

      <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 24, marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>Field Simulation</div>
            <div style={{ fontSize: 12, color: C.textMuted, marginTop: 2 }}>Session progress: {progress.toFixed(1)}%</div>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <div onClick={() => setRunning(!running)} style={{
              padding: "10px 24px", borderRadius: 10, fontSize: 13, fontWeight: 600,
              background: running ? `${C.red}20` : `linear-gradient(135deg, ${C.green}, ${C.teal})`,
              border: running ? `1px solid ${C.red}40` : "none",
              color: running ? C.red : "#060d0a", cursor: "pointer",
              transition: "all 0.2s",
            }}>{running ? "⏹ Stop" : "▶ Start Simulation"}</div>
            <div onClick={() => { setProgress(34); setSeeds(4821); setRunning(false); }} style={{
              padding: "10px 20px", borderRadius: 10, fontSize: 13,
              background: "transparent", border: `1px solid ${C.border}`, color: C.textMuted, cursor: "pointer",
            }}>↺ Reset</div>
          </div>
        </div>

        <div style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontSize: 12, color: C.textMuted }}>Session Progress</span>
            <span style={{ fontSize: 12, color: C.green, fontWeight: 600 }}>{progress.toFixed(1)}%</span>
          </div>
          <div style={{ height: 8, background: `${C.green}15`, borderRadius: 4, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${progress}%`, background: `linear-gradient(to right, ${C.green}, ${C.teal})`, borderRadius: 4, boxShadow: `0 0 12px ${C.green}60`, transition: "width 0.2s" }} />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 24 }}>
          {[
            { label: "Seeds Planted", value: seeds.toLocaleString(), color: C.green },
            { label: "Area Covered", value: `${(progress * 0.04).toFixed(2)} acre`, color: C.teal },
            { label: "Rows Complete", value: `${Math.floor(progress / 10)}/10`, color: C.amber },
            { label: "ETA", value: running ? `${((100 - progress) / 30).toFixed(0)} min` : "--", color: C.blue },
          ].map(m => (
            <div key={m.label} style={{ background: `${m.color}08`, border: `1px solid ${m.color}20`, borderRadius: 10, padding: "14px 16px", textAlign: "center" }}>
              <div style={{ fontSize: 20, fontWeight: 700, color: m.color, fontFamily: "'Courier New', monospace" }}>{m.value}</div>
              <div style={{ fontSize: 10, color: C.textMuted, marginTop: 4, textTransform: "uppercase" }}>{m.label}</div>
            </div>
          ))}
        </div>

        <FieldMap field={field} robotPos={{ r: Math.floor(progress / 14) % 10, c: Math.floor(progress * 2) % 14 }} />
      </div>

      <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 14 }}>Simulation Log</div>
        <div style={{ fontFamily: "'Courier New', monospace", fontSize: 12, color: C.textMuted, lineHeight: 2 }}>
          {[
            `[${new Date().toLocaleTimeString()}] Session initialized · Field 14×10 grid loaded`,
            `[${new Date().toLocaleTimeString()}] Robot positioned at [0,0] · Route 4 loaded`,
            `[${new Date().toLocaleTimeString()}] Soil moisture sensor: 41% avg across field`,
            `[${new Date().toLocaleTimeString()}] ${seeds.toLocaleString()} seeds dispensed · ${progress.toFixed(1)}% complete`,
            running ? `[${new Date().toLocaleTimeString()}] 🟢 Simulation RUNNING...` : `[${new Date().toLocaleTimeString()}] ⏸ Simulation PAUSED`,
          ].map((l, i) => <div key={i} style={{ borderBottom: `1px solid ${C.border}`, padding: "4px 0" }}>&gt; {l}</div>)}
        </div>
      </div>
    </div>
  );
};

// Reports Page
const ReportsPage = () => (
  <div>
    <div style={{ marginBottom: 28 }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, color: C.text, margin: 0 }}>Historical Reports</h1>
      <p style={{ color: C.textMuted, fontSize: 13, marginTop: 4 }}>Past sowing sessions · Analytics & productivity trends</p>
    </div>

    {/* Sustainability stats */}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 24 }}>
      <StatCard label="Water Saved" value="68" unit="%" icon="💧" color={C.blue} trend={4} />
      <StatCard label="Seed Waste ↓" value="92" unit="%" icon="🌱" color={C.green} trend={7} />
      <StatCard label="Labour Cut" value="87" unit="%" icon="👷" color={C.teal} />
      <StatCard label="Yield Boost" value="+34" unit="%" icon="🌾" color={C.amber} trend={11} />
    </div>

    {/* Reports Table */}
    <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 24, marginBottom: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>Sowing Session History</div>
        <div style={{ padding: "8px 16px", borderRadius: 8, background: `${C.green}15`, border: `1px solid ${C.green}30`, fontSize: 12, color: C.green, cursor: "pointer" }}>
          ↓ Export CSV
        </div>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              {["Date", "Area", "Seeds", "Efficiency", "Duration", "Status"].map(h => (
                <th key={h} style={{ textAlign: "left", padding: "10px 14px", fontSize: 11, color: C.textMuted, textTransform: "uppercase", letterSpacing: 1, borderBottom: `1px solid ${C.border}` }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {REPORTS.map((r, i) => (
              <tr key={i} style={{ transition: "background 0.2s" }}
                onMouseEnter={e => e.currentTarget.style.background = `${C.green}06`}
                onMouseLeave={e => e.currentTarget.style.background = "transparent"}
              >
                <td style={{ padding: "12px 14px", fontSize: 13, color: C.text, borderBottom: `1px solid ${C.border}` }}>{r.date}</td>
                <td style={{ padding: "12px 14px", fontSize: 13, color: C.teal, borderBottom: `1px solid ${C.border}` }}>{r.area}</td>
                <td style={{ padding: "12px 14px", fontSize: 13, color: C.green, fontFamily: "'Courier New', monospace", borderBottom: `1px solid ${C.border}` }}>{r.seeds.toLocaleString()}</td>
                <td style={{ padding: "12px 14px", borderBottom: `1px solid ${C.border}` }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ flex: 1, height: 4, background: `${C.green}20`, borderRadius: 2, minWidth: 60 }}>
                      <div style={{ height: "100%", width: `${r.efficiency}%`, background: C.green, borderRadius: 2 }} />
                    </div>
                    <span style={{ fontSize: 12, color: C.green, fontWeight: 600 }}>{r.efficiency}%</span>
                  </div>
                </td>
                <td style={{ padding: "12px 14px", fontSize: 13, color: C.textMuted, borderBottom: `1px solid ${C.border}` }}>{r.duration}</td>
                <td style={{ padding: "12px 14px", borderBottom: `1px solid ${C.border}` }}>
                  <span style={{
                    fontSize: 11, padding: "3px 10px", borderRadius: 50, fontWeight: 600,
                    background: r.status === "Completed" ? `${C.green}20` : `${C.amber}20`,
                    color: r.status === "Completed" ? C.green : C.amber,
                    border: `1px solid ${r.status === "Completed" ? C.green + "40" : C.amber + "40"}`,
                  }}>{r.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>

    {/* Efficiency Trend */}
    <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 24 }}>
      <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 20 }}>Efficiency Trend</div>
      <BarChart data={REPORTS.map(r => r.efficiency)} labels={["May 11", "May 12", "May 13", "May 14", "May 15"]} color={C.teal} />
    </div>
  </div>
);

// Settings Page
const SettingsPage = () => (
  <div>
    <div style={{ marginBottom: 28 }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, color: C.text, margin: 0 }}>Settings</h1>
      <p style={{ color: C.textMuted, fontSize: 13, marginTop: 4 }}>System configuration · SeedBot Platform v3.2.1</p>
    </div>

    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
      {[
        { title: "Robot Configuration", items: [["Seed Spacing", "12 cm"], ["Max Speed", "3.0 m/s"], ["Auto-Stop on Obstacle", "Enabled"], ["Seed Type", "Paddy (PR-126"]] },
        { title: "Sensor Thresholds", items: [["Min Soil Moisture", "30%"], ["Battery Alert At", "25%"], ["Seed Refill At", "15%"], ["Temp Alert Above", "40°C"]] },
        { title: "Notifications", items: [["Low Battery Alerts", "On"], ["Obstacle Alerts", "On"], ["Session Complete", "On"], ["Daily Summary", "On"]] },
        { title: "Field Settings", items: [["Field Size", "4.5 acre"], ["Grid Resolution", "14 × 10"], ["Active Routes", "4"], ["Zone Config", "A, B, C, D"]] },
      ].map(s => (
        <div key={s.title} style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: 24 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 16 }}>{s.title}</div>
          {s.items.map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "11px 0", borderBottom: `1px solid ${C.border}` }}>
              <span style={{ fontSize: 13, color: C.textMuted }}>{k}</span>
              <span style={{ fontSize: 13, color: C.green, fontWeight: 600, background: `${C.green}10`, padding: "3px 10px", borderRadius: 6 }}>{v}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  </div>
);

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [page, setPage] = useState("landing");
  const [active, setActive] = useState("dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [robot, setRobot] = useState(INITIAL_ROBOT);

  // Simulate live data
  useEffect(() => {
    const timer = setInterval(() => {
      setRobot(r => ({
        ...r,
        battery: Math.max(0, r.battery - 0.05),
        seedsToday: r.seedsToday + Math.floor(Math.random() * 3),
        moisture: 35 + Math.sin(Date.now() / 10000) * 15,
        temp: 28 + Math.sin(Date.now() / 20000) * 3,
        speed: 2.0 + Math.random() * 1.0,
      }));
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  const PAGE_MAP = {
    dashboard: <DashboardPage robot={robot} />,
    robot: <RobotPage robot={robot} />,
    analytics: <AnalyticsPage robot={robot} />,
    ai: <AIPage />,
    simulation: <SimulationPage />,
    reports: <ReportsPage />,
    settings: <SettingsPage />,
  };

  if (page === "landing") {
    return (
      <>
        <style>{`
          @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-16px)} }
          @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
          @keyframes ping { 0%{transform:scale(1);opacity:1} 100%{transform:scale(2.5);opacity:0} }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { background: #060d0a; color: #e8fff3; font-family: 'Segoe UI', system-ui, sans-serif; }
          ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-track { background: #060d0a; } ::-webkit-scrollbar-thumb { background: #14f08130; border-radius: 3px; }
        `}</style>
        <LandingPage onLaunch={() => setPage("app")} />
      </>
    );
  }

  return (
    <>
      <style>{`
        @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px)} }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes ping { 0%{transform:scale(1);opacity:1} 100%{transform:scale(2.5);opacity:0} }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #060d0a; color: #e8fff3; font-family: 'Segoe UI', system-ui, sans-serif; }
        ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-track { background: #060d0a; } ::-webkit-scrollbar-thumb { background: #14f08130; border-radius: 3px; }
      `}</style>

      <div style={{ display: "flex", minHeight: "100vh", background: C.bg, position: "relative" }}>
        {/* BG effect */}
        <div style={{ position: "fixed", top: "20%", right: "10%", width: 500, height: 500, borderRadius: "50%", background: `radial-gradient(circle, ${C.green}04, transparent 70%)`, pointerEvents: "none", zIndex: 0 }} />

        <Sidebar active={active} setActive={(id) => { setActive(id); setPage("app"); }} collapsed={sidebarCollapsed} setCollapsed={setSidebarCollapsed} />

        <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, position: "relative", zIndex: 1 }}>
          <Navbar robot={robot} showNotifs={showNotifs} setShowNotifs={setShowNotifs} />

          <main style={{ flex: 1, padding: "28px 28px 40px", overflowY: "auto" }} onClick={() => setShowNotifs(false)}>
            {PAGE_MAP[active] || PAGE_MAP.dashboard}
          </main>
        </div>
      </div>
    </>
  );
}
