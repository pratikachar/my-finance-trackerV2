const { useState, useMemo, useRef, useCallback } = React;

// ── CONSTANTS ─────────────────────────────────────────────────────────────────
const CI = ["Salary","Freelance","Investment","Gift","Bonus","Other Income"];
const CE = ["Food","Transport","Housing","Utilities","Healthcare","Shopping","Entertainment","Education","Savings","Other"];
const CC = {Food:"#F97316",Transport:"#3B82F6",Housing:"#8B5CF6",Utilities:"#F59E0B",Healthcare:"#EC4899",Shopping:"#EF4444",Entertainment:"#10B981",Education:"#06B6D4",Savings:"#22C55E","Other":"#9CA3AF",Salary:"#10B981",Freelance:"#3B82F6",Investment:"#8B5CF6",Gift:"#EC4899",Bonus:"#F59E0B","Other Income":"#9CA3AF"};
const CB = {Food:"#FFF7ED",Transport:"#EFF6FF",Housing:"#F5F3FF",Utilities:"#FFFBEB",Healthcare:"#FDF2F8",Shopping:"#FEF2F2",Entertainment:"#F0FDF4",Education:"#ECFEFF",Savings:"#F0FDF4","Other":"#F9FAFB",Salary:"#F0FDF4",Freelance:"#EFF6FF",Investment:"#F5F3FF",Gift:"#FDF2F8",Bonus:"#FFFBEB","Other Income":"#F9FAFB"};
const MN  = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const FM  = ["January","February","March","April","May","June","July","August","September","October","November","December"];
window.__hideAmt = false;
const INR = n => window.__hideAmt ? "₹•••••" : "₹"+Math.abs(Number(n)||0).toLocaleString("en-IN",{maximumFractionDigits:0});
const sINR = n => window.__hideAmt ? "₹•••••" : (Number(n)<0?"-":"")+INR(n);
// Global EMI calculator (used by Loans tab & reminders)
const calcEMI = (p,r,n) => { if(!p||n<=0) return 0; if(r===0) return Math.round(p/n); const mr=r/12/100; return Math.round(p*mr*Math.pow(1+mr,n)/(Math.pow(1+mr,n)-1)); };
const today = new Date();
const fom  = (y,m) => `${y}-${String(m+1).padStart(2,"0")}-01`;
const mk   = (y,m) => `${y}-${String(m+1).padStart(2,"0")}`;
const fmtD = d => new Date(d).toLocaleDateString("en-IN",{day:"2-digit",month:"short"});
// Strict YYYY-MM-DD check (rejects empty, malformed and impossible dates like 2026-02-31)
const isValidDateStr = s => {
  if(typeof s!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(s.trim())) return false;
  const [y,m,d]=s.trim().split("-").map(Number);
  const dt=new Date(y,m-1,d);
  return dt.getFullYear()===y && dt.getMonth()===m-1 && dt.getDate()===d;
};
const todayLocal = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;
const SK   = "fintrack_v6";
const TK   = "fintrack_theme";
const DEF_B = {Food:6000,Transport:3000,Housing:15000,Utilities:2000,Healthcare:2000,Shopping:5000,Entertainment:3000,Education:3000};
const DEF_S = {entries:[],goals:[],budgets:{...DEF_B},riskProfile:"medium",monthlyTarget:5000,nextId:1,nextGoalId:1,incomeCategories:[...CI],expenseCategories:[...CE],recurring:[]};
function processRecurring(s){
  const now=new Date();
  const todayStr=now.toISOString().slice(0,10);
  let newEntries=[];
  let newRecurring=[];
  let maxId=s.nextId;
  for(const r of (s.recurring||[])){
    if(!r.active) {newRecurring.push(r);continue;}
    const nextDate=new Date(r.nextDate||r.startDate);
    let shouldGen=false;
    if(r.freq==="daily"&&todayStr>=r.nextDate) shouldGen=true;
    else if(r.freq==="weekly"){
      const diffW=Math.floor((now-nextDate)/(7*86400000));
      if(diffW>=0) shouldGen=true;
    } else if(r.freq==="monthly"){
      const nextM=nextDate.getFullYear()*12+nextDate.getMonth();
      const curM=now.getFullYear()*12+now.getMonth();
      if(curM>=nextM) shouldGen=true;
    }
    if(shouldGen){
      const entry={...r.template,id:maxId++,date:todayStr};
      newEntries.push(entry);
      const newNext=new Date(nextDate);
      if(r.freq==="daily") newNext.setDate(newNext.getDate()+1);
      else if(r.freq==="weekly") newNext.setDate(newNext.getDate()+7);
      else if(r.freq==="monthly") newNext.setMonth(newNext.getMonth()+1);
      newRecurring.push({...r,nextDate:newNext.toISOString().slice(0,10)});
    } else {
      newRecurring.push(r);
    }
  }
  if(newEntries.length>0){
    return {...s,entries:[...s.entries,...newEntries],nextId:maxId,recurring:newRecurring};
  }
  return s;
}
// Added Modes
const MODES = ["Bank/UPI", "Cash"];
const ALLOC = {
  low:[{n:"PPF",p:40,c:"#8B5CF6"},{n:"Fixed Deposit",p:30,c:"#10B981"},{n:"Mutual Funds",p:20,c:"#3B82F6"},{n:"Emergency Fund",p:10,c:"#F59E0B"}],
  medium:[{n:"Mutual Funds",p:50,c:"#3B82F6"},{n:"PPF",p:20,c:"#8B5CF6"},{n:"Stocks",p:20,c:"#EF4444"},{n:"Gold/SGB",p:10,c:"#F59E0B"}],
  high:[{n:"Stocks",p:60,c:"#EF4444"},{n:"Mutual Funds",p:30,c:"#3B82F6"},{n:"Emergency Fund",p:10,c:"#F59E0B"}]
};
const ICARD = [
  {t:"PPF",ret:"7.1% p.a.",risk:"Zero risk",dur:"15 years",use:"Retirement savings",tax:"Sec 80C + tax-free",c:["#EDE9FE","#8B5CF6"],ico:"shield"},
  {t:"Mutual Funds (SIP)",ret:"10–15% p.a.",risk:"Medium",dur:"5+ years",use:"Wealth creation",tax:"ELSS qualifies 80C",c:["#DBEAFE","#3B82F6"],ico:"trend"},
  {t:"Fixed Deposit",ret:"6.5–7.25%",risk:"Low",dur:"1–5 years",use:"Short-term goals",tax:"TDS on interest",c:["#D1FAE5","#10B981"],ico:"bank"},
  {t:"NPS",ret:"10–12% p.a.",risk:"Low-Medium",dur:"Till 60",use:"Pension corpus",tax:"80CCD(1B) extra ₹50K",c:["#FEF3C7","#F59E0B"],ico:"coins"},
  {t:"Sovereign Gold Bond",ret:"2.5%+gold gain",risk:"Medium",dur:"8 years",use:"Inflation hedge",tax:"Tax-free at maturity",c:["#FCE7F3","#EC4899"],ico:"star"},
  {t:"Index Funds",ret:"12–15% p.a.",risk:"Medium",dur:"5+ years",use:"Passive investing",tax:"LTCG 10% above ₹1L",c:["#ECFEFF","#06B6D4"],ico:"bar"},
  {t:"Emergency Fund",ret:"4–6% (liquid)",risk:"Zero",dur:"Liquid",use:"Safety net 6 months",tax:"None",c:["#F0FDF4","#22C55E"],ico:"heart"},
  {t:"Direct Equity",ret:"15–20%+",risk:"High",dur:"5+ years",use:"Long-term wealth",tax:"STCG 15%, LTCG 10%",c:["#FEF2F2","#EF4444"],ico:"invest"},
];

// ── SVG ICON SYSTEM ───────────────────────────────────────────────────────────
const Ico = ({n,s=18,c="currentColor"}) => {
  const d = {
    dash:   <><rect x="3" y="3" width="7" height="7" rx="1.5" stroke={c} strokeWidth="1.7" fill="none"/><rect x="14" y="3" width="7" height="7" rx="1.5" stroke={c} strokeWidth="1.7" fill="none"/><rect x="3" y="14" width="7" height="7" rx="1.5" stroke={c} strokeWidth="1.7" fill="none"/><rect x="14" y="14" width="7" height="7" rx="1.5" stroke={c} strokeWidth="1.7" fill="none"/></>,
    list:   <path d="M8 6H20M8 12H20M8 18H20M4 6H4.01M4 12H4.01M4 18H4.01" stroke={c} strokeWidth="1.8" strokeLinecap="round"/>,
    bar:    <><rect x="3" y="12" width="4" height="9" rx="1" stroke={c} strokeWidth="1.7" fill="none"/><rect x="10" y="7" width="4" height="14" rx="1" stroke={c} strokeWidth="1.7" fill="none"/><rect x="17" y="3" width="4" height="18" rx="1" stroke={c} strokeWidth="1.7" fill="none"/></>,
    wallet: <><rect x="2" y="6" width="20" height="14" rx="2" stroke={c} strokeWidth="1.7" fill="none"/><path d="M2 10H22M6 14H8M10 14H14" stroke={c} strokeWidth="1.7" strokeLinecap="round"/></>,
    target: <><circle cx="12" cy="12" r="9" stroke={c} strokeWidth="1.7" fill="none"/><circle cx="12" cy="12" r="5" stroke={c} strokeWidth="1.7" fill="none"/><circle cx="12" cy="12" r="1.5" fill={c}/></>,
    trend:  <><path d="M3 17L9 11L13 15L21 7" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M16 7H21V12" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></>,
    invest: <><path d="M3 17L9 11L13 15L21 7" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M16 7H21V12" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></>,
    plus:   <path d="M12 5V19M5 12H19" stroke={c} strokeWidth="2.2" strokeLinecap="round"/>,
    x:      <path d="M18 6L6 18M6 6L18 18" stroke={c} strokeWidth="2.2" strokeLinecap="round"/>,
    edit:   <><path d="M11 4H4C3.45 4 3 4.45 3 5V19C3 19.55 3.45 20 4 20H18C18.55 20 19 19.55 19 19V12" stroke={c} strokeWidth="1.7" strokeLinecap="round" fill="none"/><path d="M17.5 2.5C18.88 1.12 21.12 1.12 22.5 2.5L21.5 3.5L18.5 6.5L12 14L8 15L9 11L17.5 2.5Z" stroke={c} strokeWidth="1.7" fill="none"/></>,
    trash:  <><path d="M3 6H21M8 6V4H16V6M19 6L18.1 20A1 1 0 0 1 17.1 21H6.9A1 1 0 0 1 5.9 20L5 6" stroke={c} strokeWidth="1.7" strokeLinecap="round" fill="none"/><path d="M10 11V17M14 11V17" stroke={c} strokeWidth="1.7" strokeLinecap="round"/></>,
    dl:     <><path d="M12 3V15M7 10L12 15L17 10" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M5 20H19" stroke={c} strokeWidth="1.8" strokeLinecap="round"/></>,
    ul:     <><path d="M12 15V3M7 8L12 3L17 8" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M5 20H19" stroke={c} strokeWidth="1.8" strokeLinecap="round"/></>,
    reset:  <path d="M1 4V10H7M4.07 15A9 9 0 1 0 6.93 5.36L1 10" stroke={c} strokeWidth="1.8" strokeLinecap="round" fill="none"/>,
    up:     <path d="M12 19V5M5 12L12 5L19 12" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>,
    dn:     <path d="M12 5V19M19 12L12 19L5 12" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>,
    cl:     <path d="M15 18L9 12L15 6" stroke={c} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>,
    cr:     <path d="M9 18L15 12L9 6" stroke={c} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>,
    check:  <path d="M20 6L9 17L4 12" stroke={c} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>,
    info:   <><circle cx="12" cy="12" r="9" stroke={c} strokeWidth="1.7" fill="none"/><path d="M12 8V8.01M12 11V16" stroke={c} strokeWidth="1.9" strokeLinecap="round"/></>,
    warn:   <><path d="M10.29 3.86L1.82 18A2 2 0 0 0 3.55 21H20.45A2 2 0 0 0 22.18 18L13.71 3.86A2 2 0 0 0 10.29 3.86Z" stroke={c} strokeWidth="1.7" fill="none"/><path d="M12 9V13M12 17H12.01" stroke={c} strokeWidth="1.9" strokeLinecap="round"/></>,
    bank:   <><path d="M3 10L12 3L21 10V11H3V10Z" stroke={c} strokeWidth="1.7" strokeLinejoin="round" fill="none"/><rect x="5" y="11" width="3" height="7" stroke={c} strokeWidth="1.5" fill="none"/><rect x="10.5" y="11" width="3" height="7" stroke={c} strokeWidth="1.5" fill="none"/><rect x="16" y="11" width="3" height="7" stroke={c} strokeWidth="1.5" fill="none"/><path d="M3 18H21" stroke={c} strokeWidth="1.7" strokeLinecap="round"/></>,
    shield: <><path d="M12 3L4 6.5V12C4 16.08 7.5 19.78 12 21C16.5 19.78 20 16.08 20 12V6.5L12 3Z" stroke={c} strokeWidth="1.7" strokeLinejoin="round" fill="none"/><path d="M9 12L11 14L15 10" stroke={c} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></>,
    coins:  <><circle cx="9" cy="9" r="6" stroke={c} strokeWidth="1.6" fill="none"/><path d="M9 6V12M6.5 7.5H11M6.5 10.5H11" stroke={c} strokeWidth="1.5" strokeLinecap="round"/><path d="M15 15C16.66 15 18 16.34 18 18C18 19.66 16.66 21 15 21H9C7.34 21 6 19.66 6 18C6 16.34 7.34 15 9 15" stroke={c} strokeWidth="1.5" strokeLinecap="round" fill="none"/></>,
    star:   <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" stroke={c} strokeWidth="1.7" strokeLinejoin="round" fill="none"/>,
    calc:   <><rect x="4" y="2" width="16" height="20" rx="2" stroke={c} strokeWidth="1.7" fill="none"/><rect x="8" y="6" width="8" height="3" rx="1" stroke={c} strokeWidth="1.4" fill="none"/><circle cx="8" cy="13" r="1" fill={c}/><circle cx="12" cy="13" r="1" fill={c}/><circle cx="16" cy="13" r="1" fill={c}/><circle cx="8" cy="17" r="1" fill={c}/><circle cx="12" cy="17" r="1" fill={c}/><circle cx="16" cy="17" r="1" fill={c}/></>,
    cal:    <><rect x="3" y="4" width="18" height="17" rx="2" stroke={c} strokeWidth="1.7" fill="none"/><path d="M8 2V5M16 2V5M3 9H21" stroke={c} strokeWidth="1.7" strokeLinecap="round"/></>,
    pie:    <><path d="M21.21 15.89A10 10 0 1 1 8 2.83" stroke={c} strokeWidth="1.7" strokeLinecap="round" fill="none"/><path d="M22 12A10 10 0 0 0 12 2V12H22Z" stroke={c} strokeWidth="1.7" fill="none"/></>,
    bulb:   <><path d="M9 21H15M9.5 18H14.5M12 3C8.69 3 6 5.69 6 9C6 11.12 7.07 13 8.79 14.19L9 17H15L15.21 14.19C16.93 13 18 11.12 18 9C18 5.69 15.31 3 12 3Z" stroke={c} strokeWidth="1.7" strokeLinejoin="round" fill="none"/></>,
    heart:  <path d="M20.84 4.61C19.32 3.1 16.93 3.1 15.41 4.61L12 8L8.59 4.61C7.07 3.1 4.68 3.1 3.16 4.61C1.64 6.12 1.64 8.51 3.16 10.02L12 19L20.84 10.02C22.36 8.51 22.36 6.12 20.84 4.61Z" stroke={c} strokeWidth="1.7" strokeLinejoin="round" fill="none"/>,
    flag:   <><path d="M4 15S5 14 8 14S11 15 14 15S17 14 19 14V3S17 4 14 4S11 3 8 3S5 4 4 4V15Z" stroke={c} strokeWidth="1.7" strokeLinejoin="round" fill="none"/><path d="M4 22V15" stroke={c} strokeWidth="1.7" strokeLinecap="round"/></>,
    health: <><path d="M22 12H18L15 21L9 3L6 12H2" stroke={c} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"/></>,
    lock:   <><rect x="5" y="11" width="14" height="9" rx="2" stroke={c} strokeWidth="1.7" fill="none"/><path d="M9 11V8C9 5.24 11.24 3 14 3H15C17.76 3 20 5.24 20 8" stroke={c} strokeWidth="1.7" strokeLinecap="round" fill="none"/><circle cx="12" cy="15" r="1.5" fill={c}/><path d="M12 15V16.5" stroke={c} strokeWidth="1.7" strokeLinecap="round"/></>,
    unlock: <><rect x="5" y="11" width="14" height="9" rx="2" stroke={c} strokeWidth="1.7" fill="none"/><path d="M9 11V8C9 6.34 9.84 5 12 5" stroke={c} strokeWidth="1.7" strokeLinecap="round" fill="none"/><circle cx="12" cy="15" r="1.5" fill={c}/><path d="M12 15V16.5" stroke={c} strokeWidth="1.7" strokeLinecap="round"/></>,
    starr:  <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill={c} stroke={c} strokeWidth="1.2" strokeLinejoin="round"/>,
    eye:    <><path d="M1 12S4 4 12 4S23 12 23 12S20 20 12 20S1 12 1 12Z" stroke={c} strokeWidth="1.7" fill="none"/><circle cx="12" cy="12" r="4" stroke={c} strokeWidth="1.5" fill="none"/></>,
    eyeoff: <><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20C5 20 1 12 1 12S3 7 9.06 4.06" stroke={c} strokeWidth="1.7" strokeLinecap="round" fill="none"/><path d="M10.24 5.76A6 6 0 0 1 17.94 10.24" stroke={c} strokeWidth="1.7" strokeLinecap="round" fill="none"/><path d="M14.83 14.83A4 4 0 0 1 9.17 9.17" stroke={c} strokeWidth="1.7" strokeLinecap="round" fill="none"/><path d="M23 1L1 23" stroke={c} strokeWidth="1.7" strokeLinecap="round"/></>,
    batch:  <><path d="M4 4H20V8H4V4Z" stroke={c} strokeWidth="1.5" fill="none" rx="1"/><path d="M4 10H20V14H4V10Z" stroke={c} strokeWidth="1.5" fill="none" rx="1"/><path d="M4 16H20V20H4V16Z" stroke={c} strokeWidth="1.5" fill="none" rx="1"/></>,
    building:<path d="M3 21H21M7 21V7A2 2 0 0 1 9 5H15A2 2 0 0 1 17 7V21M11 9H13M11 13H13M11 17H13" stroke={c} strokeWidth="1.7" strokeLinecap="round" fill="none"/>,
    scale:  <><path d="M12 2L12 22M6 8L14 8M6 12L14 12M6 16L10 16" stroke={c} strokeWidth="1.7" strokeLinecap="round" fill="none"/><path d="M18 16L16 12M16 12L14 16M16 12L16 22" stroke={c} strokeWidth="1.5" strokeLinecap="round" fill="none"/></>,
    debt:   <><path d="M8 7L16 7M8 11L16 11M8 15L13 15" stroke={c} strokeWidth="1.7" strokeLinecap="round"/><circle cx="18" cy="15" r="3" stroke={c} strokeWidth="1.5" fill="none"/><text x="18" y="16.5" fontSize="10" textAnchor="middle" fill={c} fontWeight="700">%</text><path d="M4 4V20" stroke={c} strokeWidth="1.7" strokeLinecap="round"/></>,
    bell:   <><path d="M18 8A6 6 0 0 0 6 8C6 15 4 16 4 16H20C20 16 18 15 18 8Z" stroke={c} strokeWidth="1.7" strokeLinejoin="round" fill="none"/><path d="M10 20A2 2 0 0 0 14 20" stroke={c} strokeWidth="1.7" strokeLinecap="round"/><path d="M12 2V4" stroke={c} strokeWidth="1.7" strokeLinecap="round"/></>,
    zap:    <path d="M13 2L3 14H12L11 22L21 10H12L13 2Z" stroke={c} strokeWidth="1.7" strokeLinejoin="round" fill="none"/>,
  };
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"
      style={{flexShrink:0,display:"inline-block"}} aria-hidden="true">
      {d[n] || null}
    </svg>
  );
};

// ── STORAGE ───────────────────────────────────────────────────────────────────
function loadData(){try{const s=localStorage.getItem(SK);return s?JSON.parse(s):null;}catch{return null;}}
function saveData(d){try{localStorage.setItem(SK,JSON.stringify(d));}catch{}}

// ── PROGRESS BAR ──────────────────────────────────────────────────────────────
const PBar = ({pct,color="#8B5CF6",h=8,bg="var(--card-border)"}) => (
  <div style={{height:h,background:bg,borderRadius:99,overflow:"hidden"}}>
    <div style={{height:"100%",width:Math.min(100,pct)+"%",background:color,borderRadius:99,transition:"width .5s ease"}}/>
  </div>
);

// ── CLOSE BUTTON ──────────────────────────────────────────────────────────────
const CloseBtn = ({onClick}) => (
  <button onClick={onClick} aria-label="Close"
    style={{width:32,height:32,borderRadius:"50%",background:"var(--card-border)",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
    <Ico n="x" s={14} c="var(--text-sec)"/>
  </button>
);

// ── CARD ──────────────────────────────────────────────────────────────────────
const Card = ({children,style={}}) => (
  <div style={{background:"var(--card-bg)",borderRadius:14,border:"1px solid var(--card-border)",boxShadow:"0 1px 4px rgba(0,0,0,0.06)",padding:"1rem 1.1rem",...style}}>
    {children}
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// CUSTOM CHARTS (replacing recharts, 100% offline SVG)
// ─────────────────────────────────────────────────────────────────────────────

// Grouped vertical bar chart for income vs expenses
const BarChartSVG = ({data, height=200}) => {
  const W=560, H=height, PL=48, PR=8, PT=10, PB=24;
  const cW=W-PL-PR, cH=H-PT-PB;
  const allVals=data.flatMap(d=>[d.inc||0,d.exp||0]);
  const maxV=Math.max(...allVals,1);
  const groupW=cW/data.length;
  const bW=Math.min(groupW*0.35,22);
  const fmt=v=>v>=1000?(v/1000).toFixed(0)+"K":v;
  const ticks=4;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{width:"100%",height:height,display:"block"}}>
      {/* Y gridlines */}
      {Array.from({length:ticks+1},(_,i)=>{
        const y=PT+cH*(1-i/ticks);
        return <g key={i}>
          <line x1={PL} y1={y} x2={W-PR} y2={y} stroke="var(--card-border)" strokeWidth="1"/>
          <text x={PL-4} y={y+4} fontSize="9" fill="var(--text-mut)" textAnchor="end">{fmt(maxV*i/ticks)}</text>
        </g>;
      })}
      {/* Bars */}
      {data.map((d,i)=>{
        const cx=PL+groupW*(i+0.5);
        const incH=(d.inc/maxV)*cH;
        const expH=(d.exp/maxV)*cH;
        return <g key={i}>
          <rect x={cx-bW-1} y={PT+cH-incH} width={bW} height={Math.max(incH,1)} fill="#10B981" rx="3"/>
          <rect x={cx+1}    y={PT+cH-expH} width={bW} height={Math.max(expH,1)} fill="#EF4444" rx="3"/>
          <text x={cx} y={H-4} fontSize="10" fill="var(--text-mut)" textAnchor="middle">{d.month}</text>
        </g>;
      })}
    </svg>
  );
};

// Horizontal bar chart for category spending
const HBarChartSVG = ({data}) => {
  if(!data||data.length===0) return null;
  const rowH=36, PL=72, PR=60, PT=4;
  const H=data.length*rowH+PT*2;
  const W=400;
  const maxV=Math.max(...data.map(d=>d.value),1);
  const fmt=v=>v>=1000?(v/1000).toFixed(1)+"K":v;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{width:"100%",height:H,display:"block"}}>
      {data.map((d,i)=>{
        const y=PT+i*rowH;
        const bW=Math.max(((d.value/maxV)*(W-PL-PR)),2);
        const color=CC[d.name]||"#9CA3AF";
        return <g key={d.name}>
          <text x={PL-6} y={y+rowH/2+4} fontSize="11" fill="var(--text)" textAnchor="end">{d.name}</text>
          <rect x={PL} y={y+6} width={bW} height={rowH-14} fill={color} rx="4"/>
          <text x={PL+bW+5} y={y+rowH/2+4} fontSize="10" fill="var(--text-sec)">{fmt(d.value)}</text>
        </g>;
      })}
    </svg>
  );
};

// Line chart for savings trend
const LineChartSVG = ({data, height=150}) => {
  const W=560, H=height, PL=44, PR=8, PT=10, PB=22;
  const cW=W-PL-PR, cH=H-PT-PB;
  const vals=data.map(d=>d.savings);
  const minV=Math.min(...vals,0);
  const maxV=Math.max(...vals,1);
  const range=maxV-minV||1;
  const fmt=v=>v>=1000?(v/1000).toFixed(0)+"K":v<0?"-"+((-v/1000).toFixed(0))+"K":v;
  const px=(i)=>PL+cW*(i/(data.length-1||1));
  const py=(v)=>PT+cH*(1-(v-minV)/range);
  const pts=data.map((d,i)=>`${px(i)},${py(d.savings)}`).join(" ");
  const apts=`${PL},${PT+cH} ${data.map((d,i)=>`${px(i)},${py(d.savings)}`).join(" ")} ${PL+cW},${PT+cH}`;
  const ticks=3;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{width:"100%",height:height,display:"block"}}>
      <defs>
        <linearGradient id="lineGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.18"/>
          <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.01"/>
        </linearGradient>
      </defs>
      {Array.from({length:ticks+1},(_,i)=>{
        const v=minV+range*(i/ticks);
        const y=PT+cH*(1-i/ticks);
        return <g key={i}>
          <line x1={PL} y1={y} x2={W-PR} y2={y} stroke="var(--card-border)" strokeWidth="1"/>
          <text x={PL-4} y={y+4} fontSize="9" fill="var(--text-mut)" textAnchor="end">{fmt(v)}</text>
        </g>;
      })}
      {data.length>1 && <polygon points={apts} fill="url(#lineGrad)"/>}
      {data.length>1 && <polyline points={pts} fill="none" stroke="#8B5CF6" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"/>}
      {data.map((d,i)=>(
        <g key={i}>
          <circle cx={px(i)} cy={py(d.savings)} r="4" fill="#8B5CF6"/>
          <text x={px(i)} y={H-4} fontSize="10" fill="var(--text-mut)" textAnchor="middle">{d.month}</text>
        </g>
      ))}
    </svg>
  );
};

// Donut / Pie chart for category breakdown
const DonutChartSVG = ({data, size=160}) => {
  const cx=size/2, cy=size/2, R=size*0.44, r=size*0.25;
  const total=data.reduce((a,d)=>a+d.value,0)||1;
  let angle=-Math.PI/2;
  const slices=[];
  if(data.length===1){
    // Full donut: outer circle in two halves, inner circle in two halves (counter-clockwise)
    const c=CC[data[0].name]||"#9CA3AF";
    const path=`M${cx} ${cy-R} A${R} ${R} 0 1 1 ${cx} ${cy+R} A${R} ${R} 0 1 1 ${cx} ${cy-R} M${cx} ${cy-r} A${r} ${r} 0 1 0 ${cx} ${cy+r} A${r} ${r} 0 1 0 ${cx} ${cy-r}`;
    slices.push({path,color:c});
  }else{
    data.forEach(d=>{
      const sweep=(d.value/total)*2*Math.PI;
      const x1=cx+R*Math.cos(angle), y1=cy+R*Math.sin(angle);
      angle+=sweep;
      const x2=cx+R*Math.cos(angle), y2=cy+R*Math.sin(angle);
      const ix1=cx+r*Math.cos(angle-sweep), iy1=cy+r*Math.sin(angle-sweep);
      const ix2=cx+r*Math.cos(angle), iy2=cy+r*Math.sin(angle);
      const large=sweep>Math.PI?1:0;
      slices.push({path:`M${x1} ${y1} A${R} ${R} 0 ${large} 1 ${x2} ${y2} L${ix2} ${iy2} A${r} ${r} 0 ${large} 0 ${ix1} ${iy1} Z`,color:CC[d.name]||"#9CA3AF"});
    });
  }
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{flexShrink:0}}>
      {slices.map((s,i)=><path key={i} d={s.path} fill={s.color} stroke="var(--card-bg)" strokeWidth="1.5" fillRule="evenodd"/>)}
    </svg>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN APP
// ─────────────────────────────────────────────────────────────────────────────
function App() {
  // Hide splash as soon as the first render is committed (no artificial delay)
  React.useEffect(() => {const s=document.getElementById("splash");if(s){s.classList.add("hide");s.setAttribute("aria-hidden","true");}},[]);
  const [dark, setDark] = useState(() => localStorage.getItem(TK)==="dark");
  React.useEffect(() => {document.documentElement.setAttribute("data-theme",dark?"dark":"light");localStorage.setItem(TK,dark?"dark":"light");},[dark]);

  const [undoStack, setUndoStack] = useState([]);
  function pushUndo(snapshot){setUndoStack(stack=>[snapshot,...stack].slice(0,10));}
  function undoLast(){
    if(undoStack.length===0)return;
    const [prev,...rest]=undoStack;
    setState(prev);
    saveData(prev);
    setUndoStack(rest);
    showToast("Undo successful");
  }

  const [toast, setToast] = React.useState(null);
  function showToast(msg, duration=2800){
    setToast(msg);
    if(window.toastTimer) clearTimeout(window.toastTimer);
    window.toastTimer=setTimeout(()=>setToast(null),duration);
  }

  const [state, setState] = useState(() => {
    const loaded = loadData();
    const base = loaded ? {...DEF_S,...loaded, budgets:{...DEF_B,...(loaded.budgets||{})}} : DEF_S;
    const processed = processRecurring(base);
    // Repair entries saved earlier with a blank/invalid date (they were invisible in every view)
    let fixed = processed;
    if((processed.entries||[]).some(e=>!isValidDateStr(e.date))){
      fixed = {...processed, entries: processed.entries.map(e=>isValidDateStr(e.date)?e:{...e,date:todayLocal})};
      window.__ftDatesRepaired = true;
    }
    if(fixed!==base){saveData(fixed);}
    return fixed;
  });
  const { entries, goals, budgets, riskProfile, monthlyTarget, nextId, nextGoalId, incomeCategories, expenseCategories } = state;
  const ic = incomeCategories || CI;
  const ec = expenseCategories || CE;

  const [tab, setTab]             = useState("dashboard");
  const [viewM, setViewM]         = useState({y:today.getFullYear(),m:today.getMonth()});
  const [recForm, setRecForm]     = useState(null);
  const [view, setView]           = useState("monthly");
  // Added advanced filtering states
const [filterType, setFilterType] = useState("all"); // "all", "income", "expense"
const [filterMode, setFilterMode] = useState("all"); // "all", "Bank/UPI", "Cash"
const [filterCat, setFilterCat]   = useState("all");  // "all" or specific category name
const [filterSearch, setFilterSearch] = useState("");
  const [showForm, setShowForm]   = useState(false);
  const [editId, setEditId]       = useState(null);
  const [showHist, setShowHist]   = useState(false);
  const [showData, setShowData]   = useState(false);
  // Added mode: "Bank/UPI" as default for form state
  const [form, setForm]           = useState({date:today.toISOString().slice(0,10),type:"expense",amount:"",category:"Food",note:"",mode:"Bank/UPI",fromMode:"Bank/UPI",toMode:"Cash",tags:""});
  const [selDate, setSelDate]     = useState(today.toISOString().slice(0,10));
  const [selWeekStart, setSelWeekStart] = useState(()=>{const d=new Date();d.setDate(d.getDate()-d.getDay()+1);return d.toISOString().slice(0,10);});
  const [sipP, setSipP]           = useState({monthly:5000,rate:12,years:10});
  const [efP, setEfP]             = useState({monthly:30000});
  const [calcTab, setCalcTab]     = useState("sip");
  const [conf, setConf] = React.useState(null);
  const [showCatForm, setShowCatForm] = React.useState(false);
  const [catForm, setCatForm] = React.useState({name:"",type:"expense"});
  const [editCat, setEditCat] = React.useState(null); // {type, index, buffer}
  const fileRef = useRef(null);

  // 🔐 PIN lock
  const PIN_KEY = "fintrack_pin";
  const [savedPin, setSavedPin] = useState(() => localStorage.getItem(PIN_KEY));
  const [pinInput, setPinInput] = useState("");
  const [pinMode, setPinMode] = useState("unlock"); // unlock | set | confirm
  const [pinConfirm, setPinConfirm] = useState("");
  const [pinErr, setPinErr] = useState("");
  const [locked, setLocked] = useState(() => savedPin !== null);
  function setPin(pin){localStorage.setItem(PIN_KEY,pin);setSavedPin(pin);}
  function clearPin(){localStorage.removeItem(PIN_KEY);setSavedPin(null);setLocked(false);setPinInput("");setPinMode("unlock");}
  function checkPin(pin){return pin===savedPin;}
  function resetAllWithPin(){
    setState(DEF_S);saveData(DEF_S);clearPin();
    setConf(null);showToast("All data and PIN reset");
  }

  // 👁 Quick-glance hide amounts — syncs to window.__hideAmt for global INR()
  const [hideAmt, setHideAmt] = useState(()=>window.__hideAmt);
  React.useEffect(() => { window.__hideAmt = hideAmt; }, [hideAmt]);

  // Swipe state for mobile delete gesture
  const [swipedId, setSwipedId] = useState(null);

  // ⭐ Favourite/pinned entries
  const [starred, setStarred] = useState(() => {try{const s=localStorage.getItem("fintrack_starred");return s?JSON.parse(s):[];}catch{return [];}});
  function toggleStar(id){
    setStarred(prev=>{const n=prev.includes(id)?prev.filter(x=>x!==id):[...prev,id];localStorage.setItem("fintrack_starred",JSON.stringify(n));return n;});
  }

  // 📋 Loan / Debt tracker
  const [loans, setLoans] = useState(() => {try{const s=localStorage.getItem("fintrack_loans");return s?JSON.parse(s):[];}catch{return [];}});
  function saveLoans(l){setLoans(l);localStorage.setItem("fintrack_loans",JSON.stringify(l));}

  // 🏦 Net worth
  const [netWorthItems, setNetWorthItems] = useState(() => {try{const s=localStorage.getItem("fintrack_networth");return s?JSON.parse(s):[];}catch{return [];}});
  function saveNetWorth(l){setNetWorthItems(l);localStorage.setItem("fintrack_networth",JSON.stringify(l));}
  const netWorthTotal = netWorthItems.reduce((a,i)=>a+(i.type==="asset"?i.value:-i.value),0);

  // 🔔 Unified reminders (SIP due + EMI due) — shown on Dashboard + per-tab
  const reminders = useMemo(() => {
    const list = [];
    const now = new Date();
    netWorthItems.filter(i=>i.type==="asset"&&i.monthly>0&&i.startDate&&!i.closed).forEach(i=>{
      const day = new Date(i.startDate).getDate();
      let d = new Date(now.getFullYear(), now.getMonth(), day);
      if(d < now) d = new Date(now.getFullYear(), now.getMonth()+1, day);
      const diff = Math.ceil((d - now) / 86400000);
      if(diff>=0 && diff<=3){
        // skip if already paid this cycle
        if(i.lastPaid){const lp=new Date(i.lastPaid);if(lp.getFullYear()===d.getFullYear()&&lp.getMonth()===d.getMonth())return;}
        list.push({type:"SIP",name:i.name,amt:i.monthly,date:d,days:diff});
      }
    });
    loans.filter(l=>l.nextDate&&!l.completed).forEach(l=>{
      const d = new Date(l.nextDate);
      const diff = Math.ceil((d - now) / 86400000);
      if(diff>=0 && diff<=7) list.push({type:"EMI",name:l.name,amt:l.emi>0?l.emi:calcEMI(l.total,l.rate,l.tenure),date:d,days:diff});
    });
    return list.sort((a,b)=>a.days-b.days);
  }, [netWorthItems, loans]);

  // 📦 Batch entry modal
  const [showBatch, setShowBatch] = useState(false);
  const [batchText, setBatchText] = useState("");

  // Tax calculator state
  const [taxRegime, setTaxRegime] = React.useState("new");
  const [ded80C, setDed80C] = React.useState(0);
  const [ded80D, setDed80D] = React.useState(0);
  const [otherDed, setOtherDed] = React.useState(0);

  // Loan form state
  const [loanForm, setLoanForm] = React.useState({name:"",total:0,rate:0,tenure:0,emi:0,paid:0,completed:false});
  const [showLoanForm, setShowLoanForm] = React.useState(false);

  // Net worth form state
  const [nwForm, setNwForm] = React.useState({name:"",value:0,type:"asset",custom:false});
  const [showNwForm, setShowNwForm] = React.useState(false);
  const [sipForm, setSipForm] = React.useState({name:"",monthly:0,rate:7,startDate:today.toISOString().slice(0,10),value:0,custom:false});
  const [showSipForm, setShowSipForm] = React.useState(false);
  const [editLoanId, setEditLoanId] = React.useState(null);
  const [editNwId, setEditNwId] = React.useState(null);

  function upd(fn){setState(s=>{pushUndo(s);const ns={...s,...fn(s)};saveData(ns);return ns;});}

  // ── DERIVED ───────────────────────────────────────────────────────────────
  const curMk = mk(viewM.y, viewM.m);
  const isNow = viewM.y===today.getFullYear() && viewM.m===today.getMonth();

  // Enhanced filtering system
const filtered = useMemo(() => {
  let res = entries;
  
  // Timeframe filter
  if(view === "daily") {
    res = res.filter(e => e.date === selDate);
  } else if(view === "weekly") {
    const mon = new Date(selWeekStart);
    const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
    res = res.filter(e => { const ed = new Date(e.date); return ed >= mon && ed <= sun; });
  } else {
    res = res.filter(e => e.date.slice(0,7) === curMk);
  }

  // Type filter (Income vs Expense dropdown)
  if (filterType !== "all") {
    if(filterType === "transfer") res = res.filter(e => e.type==="transferOut"||e.type==="transferIn");
    else res = res.filter(e => e.type === filterType);
  }
  
  // Mode filter (Cash vs Bank dropdown)
  if (filterMode !== "all") res = res.filter(e => e.mode === filterMode || (!e.mode && filterMode === "Bank/UPI")); // fallback for old data
  
  // Category filter click-through
  if (filterCat !== "all") res = res.filter(e => e.category === filterCat);

  // Search text filter
  if (filterSearch) {
    const q=filterSearch.toLowerCase();
    res = res.filter(e => (e.note||"").toLowerCase().includes(q) || (e.tags||[]).some(t=>t.toLowerCase().includes(q)));
  }

  return res;
}, [entries, view, curMk, filterType, filterMode, filterCat, filterSearch]);

const totalIn  = filtered.filter(e=>e.type==="income").reduce((a,b)=>a+b.amount,0);
const totalOut = filtered.filter(e=>e.type==="expense").reduce((a,b)=>a+b.amount,0);
const totalTransfer = filtered.filter(e=>e.type==="transferOut"||e.type==="transferIn").reduce((a,b)=>a+b.amount,0);

// Cash in hand & Bank Balance tracking across ALL time
const assetBalances = useMemo(() => {
  return entries.reduce((acc, e) => {
    const amt = e.amount;
    if (e.type === "transferOut") {
      acc[e.mode] -= amt;
    } else if (e.type === "transferIn") {
      acc[e.mode] += amt;
    } else {
      const mode = e.mode || "Bank/UPI";
      if (e.type === "income") acc[mode] += amt;
      else acc[mode] -= amt;
    }
    return acc;
  }, {"Bank/UPI": 0, "Cash": 0});
}, [entries]);
  const net      = totalIn - totalOut;
  const runBal   = entries.reduce((a,e)=>{
    if(e.type==="transferOut") return a-e.amount;
    if(e.type==="transferIn") return a+e.amount;
    return a+(e.type==="income"?e.amount:-e.amount);
  },0);

  const curMoIn  = entries.filter(e=>e.type==="income"&&e.date.slice(0,7)===curMk).reduce((a,b)=>a+b.amount,0);
  const curMoOut = entries.filter(e=>e.type==="expense"&&e.date.slice(0,7)===curMk).reduce((a,b)=>a+b.amount,0);
  const savingsRate = curMoIn>0 ? Math.round(((curMoIn-curMoOut)/curMoIn)*100) : 0;
  const healthScore = Math.min(100, Math.max(0, savingsRate * 2.5));
  const healthLevel = savingsRate>=30?{l:"Excellent",c:"#10B981",bg:"#D1FAE5"}:savingsRate>=20?{l:"Good",c:"#3B82F6",bg:"#DBEAFE"}:savingsRate>=10?{l:"Average",c:"#F59E0B",bg:"#FEF3C7"}:{l:"Needs Work",c:"#EF4444",bg:"#FEE2E2"};

  const catMap = useMemo(()=>{
    const m={};
    filtered.filter(e=>e.type==="expense").forEach(e=>{if(e.category!=="Transfer")m[e.category]=(m[e.category]||0)+e.amount;});
    return m;
  },[filtered]);
  const catData = Object.entries(catMap).map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value);
const incCatMap = useMemo(() => {
  const m = {};
  filtered.filter(e => e.type === "income").forEach(e => { if(e.category!=="Transfer")m[e.category]=(m[e.category]||0)+e.amount; });
  return m;
}, [filtered]);
const incCatData = Object.entries(incCatMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  // Analytics-specific — uses ALL entries, not filtered
  const analyticsCatMap = useMemo(()=>{const m={};entries.filter(e=>e.type==="expense").forEach(e=>{if(e.category!=="Transfer")m[e.category]=(m[e.category]||0)+e.amount;});return m;},[entries]);
  const analyticsIncCatMap = useMemo(()=>{const m={};entries.filter(e=>e.type==="income").forEach(e=>{if(e.category!=="Transfer")m[e.category]=(m[e.category]||0)+e.amount;});return m;},[entries]);
  const analyticsCatData = Object.entries(analyticsCatMap).map(([n,v])=>({name:n,value:v})).sort((a,b)=>b.value-a.value);
  const analyticsIncCatData = Object.entries(analyticsIncCatMap).map(([n,v])=>({name:n,value:v})).sort((a,b)=>b.value-a.value);
  const monthlyData = useMemo(()=>{
    return Array.from({length:6},(_,i)=>{
      const d=new Date(today.getFullYear(),today.getMonth()-(5-i),1);
      const key=mk(d.getFullYear(),d.getMonth());
      const mes=entries.filter(e=>e.date.slice(0,7)===key);
      return {month:MN[d.getMonth()],inc:mes.filter(e=>e.type==="income").reduce((a,b)=>a+b.amount,0),exp:mes.filter(e=>e.type==="expense").reduce((a,b)=>a+b.amount,0)};
    });
  },[entries]);

  const savingsTrend = monthlyData.map(m=>({month:m.month,savings:m.inc-m.exp}));

  const insights = useMemo(()=>{
    const tips=[];
    if(catData.length>0) tips.push({ico:"info",c:"#3B82F6",bg:"#EFF6FF",msg:`Top spend: ${catData[0].name} at ${INR(catData[0].value)} this period.`});
    if(curMoIn>0) tips.push({ico:savingsRate>=20?"check":"warn",c:savingsRate>=20?"#10B981":"#F59E0B",bg:savingsRate>=20?"#F0FDF4":"#FFFBEB",msg:`Savings rate is ${savingsRate}% this month — ${savingsRate>=20?"great job!":savingsRate>=10?"room to improve.":"try to cut expenses."}`});
    CE.forEach(cat=>{const spent=entries.filter(e=>e.type==="expense"&&e.date.slice(0,7)===curMk&&e.category===cat).reduce((a,b)=>a+b.amount,0);const bud=budgets[cat];if(bud&&spent>bud) tips.push({ico:"warn",c:"#EF4444",bg:"#FEF2F2",msg:`${cat} budget exceeded by ${INR(spent-bud)}.`});});
    if(monthlyTarget>0&&net>0&&net<monthlyTarget) tips.push({ico:"bulb",c:"#8B5CF6",bg:"#EDE9FE",msg:`You need ${INR(monthlyTarget-net)} more to hit your ${INR(monthlyTarget)}/month savings target.`});
    if(tips.length===0) tips.push({ico:"bulb",c:"#8B5CF6",bg:"#EDE9FE",msg:"Add income and expense entries to see personalised insights here."});
    return tips.slice(0,5);
  },[catData,savingsRate,curMoIn,net,monthlyTarget,budgets,entries,curMk]);

  const pastMonths = useMemo(()=>{
    const keys=[...new Set(entries.map(e=>e.date.slice(0,7)))].sort().reverse();
    return keys.map(k=>{
      const [y,m]=k.split("-");const mi=parseInt(m)-1;
      const mes=entries.filter(e=>e.date.slice(0,7)===k);
      const inc=mes.filter(e=>e.type==="income").reduce((a,b)=>a+b.amount,0);
      const exp=mes.filter(e=>e.type==="expense").reduce((a,b)=>a+b.amount,0);
      return {key:k,y:parseInt(y),m:mi,inc,exp,net:inc-exp,entries:mes};
    });
  },[entries]);

  // SIP formula
  const sipResult = useMemo(()=>{
    const r=sipP.rate/12/100, n=sipP.years*12;
    if(r===0) return sipP.monthly*n;
    return Math.round(sipP.monthly*((Math.pow(1+r,n)-1)/r)*(1+r));
  },[sipP]);
  const sipInvested = sipP.monthly*sipP.years*12;
  const sipGain = sipResult - sipInvested;
  const efNeeded = Math.round(efP.monthly*6);

  // 🩹 One-time notice if entries with missing dates were repaired on load
  React.useEffect(()=>{
    if(window.__ftDatesRepaired){
      window.__ftDatesRepaired = false;
      const t = setTimeout(()=>showToast("📅 Some entries had no date — set to today so they appear in the list"), 800);
      return ()=>clearTimeout(t);
    }
  },[]);

  // 📅 Auto-backup reminder (1st of month)
  React.useEffect(()=>{
    const d=new Date();
    if(d.getDate()===1){
      const lastNotif = localStorage.getItem("fintrack_bk_notif");
      if(lastNotif!==`${d.getFullYear()}-${d.getMonth()}`){
        showToast("📁 New month! Export your backup in Data settings.");
        localStorage.setItem("fintrack_bk_notif",`${d.getFullYear()}-${d.getMonth()}`);
      }
    }
  },[]);

  // 🔔 Reminder toast on app open (in-app notification for due SIP/EMI)
  React.useEffect(()=>{
    if(reminders.length>0){
      const t = setTimeout(()=>{
        const sip = reminders.filter(r=>r.type==="SIP").length;
        const emi = reminders.filter(r=>r.type==="EMI").length;
        showToast(`🔔 ${reminders.length} reminder${reminders.length>1?"s":""}: ${emi} EMI, ${sip} SIP due soon — see Dashboard`);
      }, 600);
      return ()=>clearTimeout(t);
    }
  },[]);

  // 📱 PWA manifest (inline blob URL for APK wrapper)
  React.useEffect(()=>{
    if(document.querySelector("#pwa-manifest")) return;
    const manifest = {
      name:"FinTrack",
      short_name:"FinTrack",
      description:"Personal Finance Tracker",
      start_url:"./index7.html",
      display:"standalone",
      background_color:"#0f172a",
      theme_color:"#312e81",
      icons:[{src:"data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%220.9em%22 font-size=%2290%22>💰</text></svg>",sizes:"192x192",type:"image/svg+xml"}]
    };
    const blob = new Blob([JSON.stringify(manifest)],{type:"application/json"});
    const link = document.createElement("link");
    link.id="pwa-manifest";link.rel="manifest";link.href=URL.createObjectURL(blob);
    document.head.appendChild(link);
  },[]);

  // ── HANDLERS ──────────────────────────────────────────────────────────────
 
  function openAdd(){setForm({date:new Date().toISOString().slice(0,10),type:"expense",amount:"",category:"Food",note:"",mode:"Bank/UPI",fromMode:"Bank/UPI",toMode:"Cash",tags:""});setEditId(null);setShowForm(true);}
  function openEdit(e){setForm({date:e.date,type:e.type,amount:e.amount,category:e.category,note:e.note,mode:e.mode||"Bank/UPI",fromMode:e.fromMode||"Bank/UPI",toMode:e.toMode||"Cash",tags:e.tags?e.tags.join(", "):""});setEditId(e.id);setShowForm(true);}
  // Q1: Auto-detect EMI/SIP payment from a logged expense → stops the reminder
  function checkAutoPayment(amount, dateStr){
    const d=new Date(dateStr);
    let loanChanged=false, nwChanged=false;
    const newLoans = loans.map(l=>{
      if(!l.nextDate||l.completed) return l;
      const diff=Math.ceil((new Date(l.nextDate)-d)/86400000);
      const emi=l.emi>0?l.emi:calcEMI(l.total,l.rate,l.tenure);
      if(emi>0 && Math.abs(amount-emi)/emi<0.02 && diff>=-3 && diff<=7){
        loanChanged=true;
        const nd=new Date(l.nextDate); nd.setMonth(nd.getMonth()+1);
        return {...l, paid:(l.paid||0)+emi, nextDate:nd.toISOString().slice(0,10)};
      }
      return l;
    });
    const newNw = netWorthItems.map(i=>{
      if(i.type!=="asset"||!i.monthly||!i.startDate||i.closed) return i;
      const day=new Date(i.startDate).getDate();
      let due=new Date(d.getFullYear(),d.getMonth(),day);
      if(due<d) due=new Date(d.getFullYear(),d.getMonth()+1,day);
      const diff=Math.ceil((due-d)/86400000);
      if(Math.abs(amount-i.monthly)/i.monthly<0.02 && diff>=-3 && diff<=3){
        nwChanged=true;
        return {...i, lastPaid:dateStr};
      }
      return i;
    });
    if(loanChanged){saveLoans(newLoans);showToast("✅ EMI payment recorded — reminder cleared");}
    if(nwChanged){saveNetWorth(newNw);showToast("✅ SIP contribution recorded — reminder cleared");}
  }

  function saveForm(){
    if(!form.amount||isNaN(Number(form.amount))||Number(form.amount)<=0){
      showToast("⚠️ Transaction amount must be greater than zero");
      return;
    }
    if(!isValidDateStr(form.date)){
      showToast("📅 Please enter a valid date");
      return;
    }
    const amt=parseFloat(form.amount);
    if(form.type==="transfer"){
      if(editId!==null){
        upd(s=>({entries:s.entries.filter(e=>e.id!==editId&&e.id!==editId+1)}));
      }
      const tg=Date.now();
      upd(s=>{
        const e1={date:form.date,type:"transferOut",amount:amt,note:`Transfer to ${form.toMode}`,mode:form.fromMode,fromMode:form.fromMode,toMode:form.toMode,transferGroup:tg,id:s.nextId};
        const e2={date:form.date,type:"transferIn",amount:amt,note:`Transfer from ${form.fromMode}`,mode:form.toMode,fromMode:form.fromMode,toMode:form.toMode,transferGroup:tg,id:s.nextId+1};
        return {entries:[...s.entries.filter(e=>editId===null||(e.id!==editId&&e.id!==editId+1)),e1,e2],nextId:s.nextId+2};
      });
    } else {
      const tagsArr=form.tags?form.tags.split(",").map(t=>t.trim()).filter(Boolean):[];
      const entry={...form,amount:amt,tags:tagsArr};
      if(editId!==null) upd(s=>({entries:s.entries.map(e=>e.id===editId?{...entry,id:editId}:e)}));
      else { upd(s=>({entries:[...s.entries,{...entry,id:s.nextId}],nextId:s.nextId+1})); if(entry.type==="expense") checkAutoPayment(amt, form.date); }
    }
    showToast(editId!==null?"Entry updated":"Entry added");
    setShowForm(false);
  }
  function delEntry(id){
  const e=entries.find(x=>x.id===id);
  const isTransfer=e&&e.transferGroup;
  setConf({
    msg: isTransfer?"Delete this transfer (both sides)?": "Delete this transaction?",
    onConfirm: () => {
      if(isTransfer){
        upd(s=>({entries:s.entries.filter(x=>x.transferGroup!==e.transferGroup)}));
      } else {
        upd(s=>({entries:s.entries.filter(x=>x.id!==id)}));
      }
      setConf(null);
    }
  });
}
  function addGoal(){upd(s=>({goals:[...s.goals,{id:s.nextGoalId,name:"New Goal",target:100000,saved:0}],nextGoalId:s.nextGoalId+1}));}
  function updGoal(id,k,v){upd(s=>({goals:s.goals.map(g=>g.id===id?{...g,[k]:v}:g)}));}
  function delGoal(id){upd(s=>({goals:s.goals.filter(g=>g.id!==id)}));}
  function updBudget(cat,v){upd(s=>({budgets:{...s.budgets,[cat]:Number(v)||0}}));}
async function exportCSV(){
  const rows=[["Date","Type","Amount","Category","Note","Mode"],...entries.map(e=>[e.date,e.type,e.amount,e.category,`"${e.note||""}"`,`"${e.mode||"Bank/UPI"}"`])]; 
  const todayStr=today.toISOString().slice(0,10);
  await dl(rows.map(r=>r.join(",")).join("\n"),`FinTrack_AllEntries_${todayStr}.csv`,"text/csv;charset=utf-8"); 
}

async function exportJSON(){
  const todayStr=today.toISOString().slice(0,10);
  await dl(JSON.stringify(state,null,2),`FinTrack_Backup_${todayStr}.json`,"application/json;charset=utf-8");
}

function importJSON(file){const r=new FileReader(); r.onload=e=>{try{const d=JSON.parse(e.target.result);setState(s=>{const ns={...s,...d};saveData(ns);showToast("Backup restored successfully");return ns;});}catch{showToast("Invalid backup file. Select a .json file exported from FinTrack.");}}; r.readAsText(file); }
function resetAll(){
  setConf({
    msg: "Reset ALL data? This cannot be undone.",
    onConfirm: () => { setState(DEF_S); saveData(DEF_S); setConf(null); showToast("All data reset"); }
  });
}
async function dl(content, name, type) {
  const file = new File([content], name, { type }); 
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name, text: "Finance Tracker Export" });
      showToast(`\u2705 ${name} shared successfully`);
      return;
    } catch (err) { if (err.name === 'AbortError') return; }
  }
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 2000);
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  showToast(isMobile ? `\u2705 ${name} saved \u2014 check your Downloads folder` : `\u2705 ${name} downloaded`);
}

 

  // ── TABS ──────────────────────────────────────────────────────────────────
  const TABS = [
    {id:"dashboard",label:"Dashboard",ico:"dash",ac:"#8B5CF6"},
    {id:"tracker",  label:"Tracker",  ico:"list", ac:"#3B82F6"},
    {id:"analytics",label:"Analytics",ico:"bar",  ac:"#06B6D4"},
    {id:"budget",   label:"Budget",   ico:"wallet",ac:"#10B981"},
    {id:"goals",    label:"Goals",    ico:"target",ac:"#F59E0B"},
    {id:"loans",    label:"Loans",    ico:"debt",  ac:"#F97316"},
    {id:"networth", label:"NW",       ico:"scale", ac:"#22C55E"},
    {id:"invest",   label:"Invest",   ico:"trend", ac:"#EC4899"},
    {id:"taxcalc",  label:"Tax",      ico:"calc",  ac:"#8B5CF6"},
    {id:"settings", label:"\u2699",  ico:"calc", ac:"#64748b"},
  ];

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER SECTIONS
  // ─────────────────────────────────────────────────────────────────────────

  const renderDashboard = () => (
    <div>
      {/* 🔔 Unified reminders banner (in-app notifications) */}
      {reminders.length>0 && (
        <Card style={{marginBottom:12,background:"linear-gradient(135deg,#FEF3C7,var(--card-bg))",border:"1px solid #F59E0B"}}>
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
            <Ico n="bell" s={15} c="#D97706"/>
            <p style={{margin:0,fontSize:13,fontWeight:700,color:"#D97706"}}>Due Soon ({reminders.length})</p>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:5}}>
            {reminders.map((r,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",fontSize:12}}>
                <span style={{color:"var(--text-sec)"}}>{r.type==="SIP"?"💰 SIP":"🏦 EMI"} · {r.name}</span>
                <span style={{fontWeight:700,color:r.type==="SIP"?"#059669":"#DC2626"}}>{INR(r.amt)} {r.days===0?"today":`in ${r.days}d`}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
      {/* Health Score */}
      <Card style={{marginBottom:12,background:`linear-gradient(135deg,${healthLevel.bg},var(--card-bg))`}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <div style={{width:36,height:36,borderRadius:10,background:healthLevel.c+"22",display:"flex",alignItems:"center",justifyContent:"center"}}>
              <Ico n="health" s={18} c={healthLevel.c}/>
            </div>
            <div>
              <p style={{margin:0,fontSize:11,color:"var(--text)",fontWeight:500,textTransform:"uppercase",letterSpacing:"0.06em"}}>Financial Health</p>
              <p style={{margin:0,fontSize:15,fontWeight:600,color:healthLevel.c}}>{healthLevel.l}</p>
            </div>
          </div>
          <div style={{textAlign:"right"}}>
            <p style={{margin:0,fontSize:28,fontWeight:700,color:healthLevel.c}}>{Math.round(healthScore)}</p>
            <p style={{margin:0,fontSize:10,color:"var(--text)"}}>/ 100</p>
          </div>
        </div>
        <PBar pct={healthScore} color={healthLevel.c} bg={healthLevel.c+"22"} h={6}/>
        <p style={{margin:"6px 0 0",fontSize:11,color:"var(--text)"}}>Savings rate: <strong style={{color:healthLevel.c}}>{savingsRate}%</strong> this month &nbsp;·&nbsp; Target: 20%+</p>
      </Card>

      {/* Summary cards */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:10,marginBottom:12}}>
        {[
          {l:"Income",v:curMoIn,c:"#10B981",ico:"up"},
          {l:"Expenses",v:curMoOut,c:"#EF4444",ico:"dn"},
          {l:"Net Savings",v:net,c:net>=0?"#8B5CF6":"#EF4444",ico:"zap"},
          {l:"Monthly Target",v:monthlyTarget,c:"#F59E0B",ico:"target"},
        ].map(c=>(
          <div key={c.l} onClick={()=>{setViewM({y:today.getFullYear(),m:today.getMonth()});setTab("tracker");}} style={{cursor:"pointer"}}>
          <Card style={{background:"var(--card-bg)",borderLeft:`4px solid ${c.c}`}}>
            <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}>
              <Ico n={c.ico} s={14} c={c.c}/><p style={{margin:0,fontSize:10,color:c.c,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.06em"}}>{c.l}</p>
            </div>
            <p style={{margin:0,fontSize:19,fontWeight:700,color:c.c}}>{INR(c.v)}</p>
          </Card>
          </div>
        ))}
      </div>
      {/* Cash & Bank Balances display */}
<div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:12}}>
  <Card style={{padding:"10px 12px", background:dark?"#1e293b":"#f8fafc"}}>
    <p style={{margin:0, fontSize:10, color:dark?"#94a3b8":"#475569", fontWeight:600}}>BANK / UPI BALANCE</p>
    <p style={{margin:"4px 0 0", fontSize:16, fontWeight:700, color:dark?"#60a5fa":"#1e3a8a"}}>{sINR(assetBalances["Bank/UPI"])}</p>
  </Card>
  <Card style={{padding:"10px 12px", background:dark?"#1e293b":"#f8fafc"}}>
    <p style={{margin:0, fontSize:10, color:dark?"#94a3b8":"#475569", fontWeight:600}}>CASH IN HAND</p>
    <p style={{margin:"4px 0 0", fontSize:16, fontWeight:700, color:dark?"#fbbf24":"#b45309"}}>{sINR(assetBalances["Cash"])}</p>
  </Card>
</div>
      {/* Monthly target editor */}
      <Card style={{marginBottom:12}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
          <Ico n="flag" s={15} c="#F59E0B"/><p style={{margin:0,fontSize:12,fontWeight:600,color:"var(--text)"}}>Monthly Savings Target</p>
        </div>
        <div style={{display:"flex",gap:8,alignItems:"center"}}>
          <input type="number" value={monthlyTarget} onChange={e=>upd(()=>({monthlyTarget:Number(e.target.value)}))} style={{flex:1,borderRadius:8,border:"1.5px solid #E5E7EB",padding:"7px 10px",fontSize:13,outline:"none"}}/>
          {net>0&&net>=monthlyTarget&&<span style={{fontSize:11,padding:"3px 10px",borderRadius:99,background:"#D1FAE5",color:"#10B981",fontWeight:500,whiteSpace:"nowrap"}}>Target met!</span>}
          {net>0&&net<monthlyTarget&&<span style={{fontSize:11,padding:"3px 10px",borderRadius:99,background:"#FEF3C7",color:"#F59E0B",fontWeight:500,whiteSpace:"nowrap"}}>{INR(monthlyTarget-net)} to go</span>}
        </div>
      </Card>

      {/* Smart Insights */}
      <Card style={{marginBottom:12}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
          <Ico n="bulb" s={15} c="#8B5CF6"/><p style={{margin:0,fontSize:12,fontWeight:600,color:"var(--text)"}}>Smart Insights</p>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:7}}>
          {insights.map((ins,i)=>(
            <div key={i} style={{display:"flex",alignItems:"flex-start",gap:8,padding:"8px 10px",borderRadius:8,background:ins.bg}}>
              <div style={{marginTop:1,flexShrink:0}}><Ico n={ins.ico} s={14} c={ins.c}/></div>
              <p style={{margin:0,fontSize:12,color:"var(--text)",lineHeight:1.5}}>{ins.msg}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Calendar heatmap — spending intensity */}
      <Card style={{marginBottom:12}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
          <Ico n="cal" s={15} c="#F97316"/><p style={{margin:0,fontSize:12,fontWeight:600,color:"var(--text)"}}>Spending Heatmap — {FM[today.getMonth()]} {today.getFullYear()}</p>
        </div>
        {(()=>{
          const y=today.getFullYear(),m=today.getMonth();
          const daysInMo=new Date(y,m+1,0).getDate();
          const firstDow=new Date(y,m,1).getDay();
          const dailyTotals={};
          entries.filter(e=>e.type==="expense"&&e.date>=`${y}-${String(m+1).padStart(2,"0")}-01`&&e.date<=`${y}-${String(m+1).padStart(2,"0")}-${daysInMo}`).forEach(e=>{dailyTotals[parseInt(e.date.slice(8))]=(dailyTotals[parseInt(e.date.slice(8))]||0)+e.amount;});
          const vals=Object.values(dailyTotals);
          const maxV=Math.max(...vals,1);
          const getIntensity=(day)=>{
            const amt=dailyTotals[day]||0;
            if(amt===0) return 0;
            const r=amt/maxV;
            if(r>0.75) return 4;
            if(r>0.5) return 3;
            if(r>0.25) return 2;
            return 1;
          };
          const shades=["var(--card-border)","rgba(239,68,68,0.2)","rgba(239,68,68,0.4)","rgba(239,68,68,0.65)","rgba(239,68,68,0.9)"];
          const days=[];
          for(let i=0;i<firstDow;i++) days.push(null);
          for(let d=1;d<=daysInMo;d++) days.push(d);
          const weeks=[];
          for(let i=0;i<days.length;i+=7) weeks.push(days.slice(i,i+7));
          return <div style={{display:"flex",flexDirection:"column",gap:3}}>{weeks.map((wk,wi)=><div key={wi} style={{display:"flex",gap:3}}>{wk.map((d,di)=>{
            if(d===null) return <div key={di} style={{width:18,height:18,borderRadius:4}}/>;
            const int=getIntensity(d);
            return <div key={di} title={`Day ${d}: ${dailyTotals[d]?INR(dailyTotals[d]):"₹0"}`} style={{width:18,height:18,borderRadius:4,background:shades[int],cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",position:"relative"}}>
              {d===today.getDate()&&<div style={{position:"absolute",width:6,height:6,borderRadius:"50%",background:"#EF4444",top:-2,right:-2}}/>}
            </div>;
          })}</div>)}<p style={{margin:"6px 0 0",fontSize:9,color:"var(--text-mut)",textAlign:"center"}}>Darker = higher spending · Today <span style={{display:"inline-block",width:6,height:6,borderRadius:"50%",background:"#EF4444"}}/></p></div>;
        })()}
      </Card>

      {/* Recent transactions */}
      <Card>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <Ico n="list" s={15} c="#6B7280"/><p style={{margin:0,fontSize:12,fontWeight:600,color:"var(--text)"}}>Recent Transactions</p>
          </div>
          <button onClick={()=>setTab("tracker")} style={{fontSize:11,color:"#8B5CF6",background:"none",border:"none",cursor:"pointer",fontWeight:500}}>View all</button>
        </div>
        {entries.length===0?(
          <p style={{fontSize:12,color:"#9CA3AF",textAlign:"center",padding:"1rem 0"}}>No transactions yet.</p>
        ):(
          <div style={{display:"flex",flexDirection:"column",gap:6}}>
              {[...entries].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5).map(e=>{
              const isTransfer=e.type==="transferOut"||e.type==="transferIn";
              const sign=e.type==="income"||e.type==="transferIn"?"+":"-";
              const col=isTransfer?"#3B82F6":e.type==="income"?"#10B981":"#EF4444";
              return (
              <div key={e.id} style={{display:"flex",alignItems:"center",gap:8}}>
                <div style={{width:32,height:32,borderRadius:8,background:isTransfer?"#EFF6FF":CB[e.category]||"#F9FAFB",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                  <span style={{fontSize:10,fontWeight:700,color:isTransfer?"#3B82F6":CC[e.category]||"#888"}}>{isTransfer?"→":e.category.slice(0,3).toUpperCase()}</span>
                </div>
                <div style={{flex:1,minWidth:0}}>
                  <p style={{margin:0,fontSize:12,fontWeight:500,color:"var(--text)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{isTransfer?`Transfer: ${e.mode||"Bank/UPI"} → ${e.toMode||"Cash"}`:e.category}{e.note&&<span style={{fontWeight:400,color:"var(--text-sec)"}}> · {e.note}</span>}</p>
                  <p style={{margin:0,fontSize:10,color:"var(--text-mut)"}}>{fmtD(e.date)}</p>
                </div>
                <span style={{fontSize:13,fontWeight:600,color:col,whiteSpace:"nowrap"}}>{sign}{INR(e.amount)}</span>
              </div>);})
            }
          </div>
        )}
      </Card>
    </div>
  );

  const renderTracker = () => (
    <div>
      {/* Month nav + views */}
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12,flexWrap:"wrap",gap:8}}>
        <div style={{display:"flex",alignItems:"center",gap:6}}>
          <button onClick={()=>setViewM(({y,m})=>m===0?{y:y-1,m:11}:{y,m:m-1})} style={{width:32,height:32,borderRadius:8,border:"1px solid var(--card-border)",background:"var(--card-bg)",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>
            <Ico n="cl" s={14} c="var(--text)"/>
          </button>
          <span style={{fontSize:14,fontWeight:600,minWidth:110,textAlign:"center",color:"var(--text)"}}>
            {FM[viewM.m]} {viewM.y}
            {isNow&&<span style={{fontSize:9,background:"#8B5CF6",color:"#fff",borderRadius:99,padding:"1px 6px",marginLeft:5}}>now</span>}
          </span>
          <button onClick={()=>setViewM(({y,m})=>m===11?{y:y+1,m:0}:{y,m:m+1})} style={{width:32,height:32,borderRadius:8,border:"1px solid var(--card-border)",background:"var(--card-bg)",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>
            <Ico n="cr" s={14} c="var(--text)"/>
          </button>
          {!isNow&&<button onClick={()=>{setViewM({y:today.getFullYear(),m:today.getMonth()});setSelDate(today.toISOString().slice(0,10));}} style={{fontSize:10,padding:"4px 8px",borderRadius:6,border:"1px solid #8B5CF6",background:"#EDE9FE",color:"#8B5CF6",cursor:"pointer",fontWeight:600,whiteSpace:"nowrap"}}>Today</button>}
        </div>
        <div style={{display:"flex",gap:5}}>
          {[["daily","#F97316"],["weekly","#3B82F6"],["monthly","#8B5CF6"]].map(([v,c])=>(
            <button key={v} onClick={()=>setView(v)} style={{fontSize:11,padding:"4px 11px",borderRadius:99,border:"1.5px solid",cursor:"pointer",fontWeight:500,textTransform:"capitalize",borderColor:view===v?c:"var(--card-border)",background:view===v?c:"var(--card-bg)",color:view===v?"#fff":"var(--text-sec)"}}>{v}</button>
          ))}
        </div>
      </div>
	  {/* Advanced Dropdown Filter UI Strip */}
<Card style={{marginBottom: 12, padding: "10px 12px", display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8}}>
  <div>
    <label style={{fontSize:9, fontWeight:700, color:"#6B7280", display:"block", marginBottom:4}}>TYPE</label>
    <select value={filterType} onChange={e=>{setFilterType(e.target.value); setFilterCat("all");}} style={{width:"100%", padding:"6px", fontSize:12, borderRadius:6, border:"1px solid var(--input-border)",background:"var(--input-bg)",color:"var(--text)"}}>
      <option value="all">All Types</option>
      <option value="income">Income Only</option>
      <option value="expense">Expenses Only</option>
      <option value="transfer">Transfers</option>
    </select>
  </div>
  <div>
    <label style={{fontSize:9, fontWeight:700, color:"#6B7280", display:"block", marginBottom:4}}>PAYMENT MODE</label>
    <select value={filterMode} onChange={e=>setFilterMode(e.target.value)} style={{width:"100%", padding:"6px", fontSize:12, borderRadius:6, border:"1px solid var(--input-border)",background:"var(--input-bg)",color:"var(--text)"}}>
      <option value="all">All Modes</option>
      <option value="Bank/UPI">Bank / UPI</option>
      <option value="Cash">Cash</option>
    </select>
  </div>
  <div>
    <label style={{fontSize:9, fontWeight:700, color:"#6B7280", display:"block", marginBottom:4}}>CATEGORY</label>
    <select value={filterCat} onChange={e=>setFilterCat(e.target.value)} style={{width:"100%", padding:"6px", fontSize:12, borderRadius:6, border:"1px solid var(--input-border)",background:"var(--input-bg)",color:"var(--text)"}}>
      <option value="all">All Categories</option>
      {(filterType === "income" ? ic : filterType === "expense" ? ec : [...ic, ...ec]).map(c => (
        <option key={c} value={c}>{c}</option>
      ))}
    </select>
  </div>
  <div>
    <label style={{fontSize:9, fontWeight:700, color:"#6B7280", display:"block", marginBottom:4}}>SEARCH</label>
    <input type="text" value={filterSearch} onChange={e=>setFilterSearch(e.target.value)} placeholder="notes or tags..." style={{width:"100%", padding:"6px", fontSize:12, borderRadius:6, border:"1px solid var(--input-border)", background:"var(--input-bg)", color:"var(--text)", outline:"none", boxSizing:"border-box"}}/>
  </div>
</Card>

      {/* Date/Week picker for daily/weekly views */}
      {view === "daily" && (
        <Card style={{marginBottom:12,padding:"10px 12px"}}>
          <label style={{fontSize:9,fontWeight:700,color:"#6B7280",display:"block",marginBottom:4,textTransform:"uppercase",letterSpacing:"0.06em"}}>Select Date</label>
          <input type="date" value={selDate} onChange={e=>setSelDate(e.target.value)} style={{width:"100%",boxSizing:"border-box",borderRadius:8,border:"1.5px solid var(--input-border)",padding:"8px 10px",fontSize:13,outline:"none",background:"var(--input-bg)",color:"var(--text)"}}/>
        </Card>
      )}
      {view === "weekly" && (
        <Card style={{marginBottom:12,padding:"10px 12px"}}>
          <label style={{fontSize:9,fontWeight:700,color:"#6B7280",display:"block",marginBottom:4,textTransform:"uppercase",letterSpacing:"0.06em"}}>Week Starting (Mon)</label>
          <input type="date" value={selWeekStart} onChange={e=>setSelWeekStart(e.target.value)} style={{width:"100%",boxSizing:"border-box",borderRadius:8,border:"1.5px solid var(--input-border)",padding:"8px 10px",fontSize:13,outline:"none",background:"var(--input-bg)",color:"var(--text)"}}/>
        </Card>
      )}

      {/* Mini summary */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8,marginBottom:12}}>
        {[{l:"In",v:totalIn,c:"#10B981",bg:"#F0FDF4"},{l:"Out",v:totalOut,c:"#EF4444",bg:"#FEF2F2"},{l:"Transfer",v:totalTransfer,c:"#3B82F6",bg:"#EFF6FF"},{l:"Net",v:net,c:net>=0?"#8B5CF6":"#EF4444",bg:net>=0?"#EDE9FE":"#FEF2F2"}].map(c=>(
          <div key={c.l} style={{background:c.bg,borderRadius:10,padding:"10px 12px"}}>
            <p style={{margin:"0 0 2px",fontSize:9,color:c.c,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.07em"}}>{c.l}</p>
            <p style={{margin:0,fontSize:15,fontWeight:700,color:c.c}}>{INR(c.v)}</p>
          </div>
        ))}
      </div>

      {/* Category horizontal bar chart */}
      {catData.length>0&&(
        <Card style={{marginBottom:12,padding:"1rem"}}>
          <p style={{margin:"0 0 10px",fontSize:11,fontWeight:600,color:"#6B7280",textTransform:"uppercase",letterSpacing:"0.07em"}}>Spending by category</p>
          <HBarChartSVG data={catData}/>
        </Card>
      )}

      {/* Entry list */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
        <p style={{margin:0,fontSize:11,fontWeight:600,color:"#6B7280",textTransform:"uppercase",letterSpacing:"0.07em"}}>Entries ({filtered.length})</p>
        {filtered.length>0&&<button onClick={async ()=>{const rows=[["Date","Type","Amount","Category","Note","Mode"],...filtered.map(e=>[e.date,e.type,e.amount,e.category,`"${e.note||""}"`,`"${e.mode||"Bank/UPI"}"`])]; await dl(rows.map(r=>r.join(",")).join("\n"),`FinTrack_${curMk}.csv`,"text/csv;charset=utf-8");}} style={{fontSize:11,color:"#3B82F6",background:"none",border:"none",cursor:"pointer",display:"flex",alignItems:"center",gap:4,fontWeight:500}}> <Ico n="dl" s={12} c="#3B82F6"/> Month CSV </button>}
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:6}}>
        {filtered.length===0?(
          <div style={{textAlign:"center",padding:"2.5rem",color:"var(--text-mut)",fontSize:13}}>
            <div style={{width:48,height:48,borderRadius:"50%",background:"var(--card-border)",margin:"0 auto 10px",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="list" s={22} c="var(--text-mut)"/></div>
            No entries — tap <strong style={{color:"#8B5CF6"}}>+ Add entry</strong> to begin
          </div>
        ):(()=>{
          const sorted = [...filtered].sort((a,b)=>b.date.localeCompare(a.date));
          let runningBal = 0;
          const allEntries = [...entries].sort((a,b)=>a.date.localeCompare(a.date)||a.id-b.id);
          const dateBalances = {};
          allEntries.forEach(e=>{
            if(e.type==="transferOut") runningBal-=e.amount;
            else if(e.type==="transferIn") runningBal+=e.amount;
            else runningBal+=(e.type==="income"?e.amount:-e.amount);
            dateBalances[e.id]=runningBal;
          });
          return sorted.map(e=>{
            const isStarred = starred.includes(e.id);
            const bal = dateBalances[e.id]||0;
            const isSwiped = swipedId===e.id;
            return <div key={e.id} style={{position:"relative",overflow:"hidden",borderRadius:12,marginBottom:0}}
              onTouchStart={t=>{const start=t.touches[0].clientX;const handler=ev=>{const dx=start-ev.touches[0].clientX;if(dx>60)setSwipedId(e.id);else if(dx<-30)setSwipedId(null);ev.currentTarget.removeEventListener("touchmove",handler);ev.currentTarget.removeEventListener("touchend",handler);};t.currentTarget.addEventListener("touchmove",handler);t.currentTarget.addEventListener("touchend",handler);}}>
              <div style={{position:"absolute",right:0,top:0,bottom:0,display:"flex",alignItems:"center",background:"#FEE2E2",padding:"0 16px",borderRadius:"0 12px 12px 0",transform:`translateX(${isSwiped?0:60}px)`,transition:"transform .2s"}}>
                <button onClick={()=>{delEntry(e.id);setSwipedId(null);}} style={{background:"none",border:"none",cursor:"pointer",display:"flex",alignItems:"center",gap:4,color:"#EF4444",fontSize:11,fontWeight:600,whiteSpace:"nowrap"}}><Ico n="trash" s={14} c="#EF4444"/> Delete</button>
              </div>
              <div style={{display:"flex",alignItems:"center",gap:6,background:"var(--card-bg)",border:`1px solid ${isStarred?"#F59E0B44":"var(--card-border)"}`,borderRadius:12,padding:"8px 10px",boxShadow:"0 1px 3px rgba(0,0,0,0.04)",transform:`translateX(${isSwiped?-60:0}px)`,transition:"transform .2s"}}>
                <button onClick={()=>toggleStar(e.id)} style={{width:22,height:22,borderRadius:6,border:"none",background:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",padding:0,flexShrink:0}}>
                  <Ico n={isStarred?"starr":"star"} s={13} c={isStarred?"#F59E0B":"var(--text-mut)"}/>
                </button>
                <div style={{width:30,height:30,borderRadius:8,background:e.type==="transferOut"||e.type==="transferIn"?"#EFF6FF":CB[e.category]||"#F3F4F6",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                  <span style={{fontSize:8,fontWeight:800,color:e.type==="transferOut"||e.type==="transferIn"?"#3B82F6":CC[e.category]||"#888"}}>{e.type==="transferOut"||e.type==="transferIn"?"→":e.category.slice(0,3).toUpperCase()}</span>
                </div>
                <div style={{flex:1,minWidth:0}}>
                  <p style={{margin:0,fontSize:11,fontWeight:600,color:"var(--text)"}}>{e.type==="transferOut"||e.type==="transferIn"?`→ ${e.mode||"Bank/UPI"} → ${e.toMode||"Cash"}`:e.category}{e.note&&<span style={{fontWeight:400,color:"var(--text-sec)"}}> · {e.note}</span>}</p>
                  <p style={{margin:0,fontSize:9,color:"var(--text-mut)"}}>{fmtD(e.date)} <span style={{padding:"1px 4px",borderRadius:3,background:e.mode==="Cash"?"rgba(245,158,11,0.15)":"rgba(59,130,246,0.15)",color:e.mode==="Cash"?"#D97706":"#3B82F6",fontWeight:600,fontSize:8}}>{e.mode||"UPI"}</span>{(e.tags||[]).filter(Boolean).map(t=><span key={t} style={{marginLeft:3,padding:"1px 4px",borderRadius:3,background:"rgba(139,92,246,0.15)",color:"#8B5CF6",fontWeight:600,fontSize:8}}>{t}</span>)}</p>
                </div>
                <div style={{textAlign:"right",flexShrink:0}}>
                  <span style={{fontSize:12,fontWeight:700,color:e.type==="income"?"#10B981":e.type==="transferOut"||e.type==="transferIn"?"#3B82F6":"#EF4444",whiteSpace:"nowrap",display:"block"}}>{e.type==="income"||e.type==="transferIn"?"+":"-"}{INR(e.amount)}</span>
                  <span style={{fontSize:8,color:bal>=0?"#10B981":"#EF4444",fontWeight:600,whiteSpace:"nowrap"}}>{bal>=0?"+":""}{INR(bal)}</span>
                </div>
                {e.type==="transferOut"||e.type==="transferIn"?<span style={{fontSize:8,color:"#3B82F6",background:"#EFF6FF",padding:"3px 5px",borderRadius:4}}>TRF</span>:<button onClick={()=>openEdit(e)} style={{width:24,height:24,borderRadius:6,border:"1px solid var(--card-border)",background:"var(--card-bg)",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}} aria-label="Edit"><Ico n="edit" s={11} c="var(--text-sec)"/></button>}
                <button onClick={()=>{setSwipedId(null);delEntry(e.id);}} style={{width:24,height:24,borderRadius:6,border:"1px solid var(--card-border)",background:"var(--card-bg)",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}} aria-label="Delete"><Ico n="trash" s={11} c="#EF4444"/></button>
              </div>
            </div>;
          });
        })()}
      </div>
    </div>
  );

  const renderAnalytics = () => (
    <div>
      {/* Income vs Expenses grouped bar */}
      <Card style={{marginBottom:12}}>
      {/* Income Breakdown Chart & Category List */}
{analyticsIncCatData.length > 0 && (
  <Card style={{marginBottom:12}}>
    <p style={{margin:"0 0 10px",fontSize:11,fontWeight:600,color:"#6B7280",textTransform:"uppercase",letterSpacing:"0.07em"}}>Income breakdown</p>
    <div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
      <DonutChartSVG data={analyticsIncCatData} size={160}/>
      <div style={{flex:1,display:"flex",flexDirection:"column",gap:5}}>
        {analyticsIncCatData.map(c=>(
          <div key={c.name} onClick={()=>{setFilterType("income"); setFilterCat(c.name); setTab("tracker");}} style={{display:"flex",alignItems:"center",gap:8, cursor:"pointer",padding:"4px 6px",borderRadius:8}}>
            <div style={{width:12,height:12,borderRadius:3,background:CC[c.name]||"#9CA3AF",flexShrink:0}}/>
            <span style={{fontSize:13,color:"var(--text)",flex:1}}>{c.name} 🔍</span>
            <span style={{fontSize:13,fontWeight:600,color:"var(--text)"}}>{INR(c.value)}</span>
          </div>
        ))}
      </div>
    </div>
  </Card>
)}
        <p style={{margin:"0 0 10px",fontSize:11,fontWeight:600,color:"#6B7280",textTransform:"uppercase",letterSpacing:"0.07em"}}>Income vs Expenses — last 6 months</p>
        <BarChartSVG data={monthlyData} height={200}/>
        <div style={{display:"flex",gap:24,justifyContent:"center",marginTop:8}}>
          {[["#10B981","Income"],["#EF4444","Expenses"]].map(([c,l])=><div key={l} style={{display:"flex",alignItems:"center",gap:6,fontSize:13,color:"var(--text-sec)"}}><div style={{width:12,height:12,borderRadius:3,background:c}}/>{l}</div>)}
        </div>
      </Card>

      {/* Savings trend line */}
      <Card style={{marginBottom:12}}>
        <p style={{margin:"0 0 10px",fontSize:11,fontWeight:600,color:"#6B7280",textTransform:"uppercase",letterSpacing:"0.07em"}}>Savings Trend</p>
        <LineChartSVG data={savingsTrend} height={150}/>
      </Card>

      {/* Expense donut breakdown */}
      {analyticsCatData.length>0&&(
        <Card style={{marginBottom:12}}>
          <p style={{margin:"0 0 10px",fontSize:11,fontWeight:600,color:"#6B7280",textTransform:"uppercase",letterSpacing:"0.07em"}}>Expense breakdown</p>
          <div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
            <DonutChartSVG data={analyticsCatData} size={160}/>
            <div style={{flex:1,display:"flex",flexDirection:"column",gap:5}}>
              {analyticsCatData.map(c=>(
<div key={c.name} onClick={()=>{setFilterType("expense"); setFilterCat(c.name); setTab("tracker");}} style={{display:"flex",alignItems:"center",gap:8, cursor:"pointer",padding:"4px 6px",borderRadius:8}}>
                  <div style={{width:12,height:12,borderRadius:3,background:CC[c.name]||"#9CA3AF",flexShrink:0}}/>
                  <span style={{fontSize:13,color:"var(--text)",flex:1}}>{c.name}</span>
                  <span style={{fontSize:13,fontWeight:600,color:"var(--text)"}}>{INR(c.value)}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Monthly summary table */}
      <Card>
        <p style={{margin:"0 0 10px",fontSize:11,fontWeight:600,color:"#6B7280",textTransform:"uppercase",letterSpacing:"0.07em"}}>Monthly summary</p>
        <div style={{display:"flex",flexDirection:"column",gap:6}}>
          {monthlyData.map((m,i)=>{const s=m.inc-m.exp;return(
            <div key={m.month} onClick={()=>{const d=new Date(today.getFullYear(),today.getMonth()-(5-i),1);setViewM({y:d.getFullYear(),m:d.getMonth()});setTab("tracker");}} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 10px",background:"var(--card-bg)",borderRadius:8,cursor:"pointer"}}>
              <div style={{width:36,height:36,borderRadius:8,background:"#EDE9FE",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                <span style={{fontSize:10,fontWeight:700,color:"#8B5CF6"}}>{m.month}</span>
              </div>
              <div style={{flex:1}}>
                <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                  <span style={{fontSize:11,color:"#10B981"}}>+{INR(m.inc)}</span>
                  <span style={{fontSize:11,color:"#9CA3AF"}}>·</span>
                  <span style={{fontSize:11,color:"#EF4444"}}>-{INR(m.exp)}</span>
                </div>
                <PBar pct={m.inc>0?Math.min(100,(m.exp/m.inc)*100):0} color={s>=0?"#8B5CF6":"#EF4444"} h={4} bg="var(--card-border)"/>
              </div>
              <span style={{fontSize:12,fontWeight:700,color:s>=0?"#8B5CF6":"#EF4444",whiteSpace:"nowrap"}}>{s>=0?"+":""}{INR(s)}</span>
            </div>
          );})}
        </div>
      </Card>
    </div>
  );

  const renderBudget = () => {
    const curMonthEntries = entries.filter(e=>e.date.slice(0,7)===mk(today.getFullYear(),today.getMonth()));
    const lastMonthKey=mk(today.getFullYear()- (today.getMonth()===0?1:0), today.getMonth()===0?11:today.getMonth()-1);
    return (
      <div>
        <Card style={{marginBottom:12,background:dark?"linear-gradient(135deg,#064e3b,var(--card-bg))":"linear-gradient(135deg,#F0FDF4,#fff)"}}>
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
            <Ico n="info" s={14} c="#10B981"/>
            <p style={{margin:0,fontSize:12,color:"var(--text)"}}>Set monthly spending limits per category. Unused budget rolls over.</p>
          </div>
        </Card>
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          {ec.map(cat=>{
            const spentPrev=entries.filter(e=>e.type==="expense"&&e.date.slice(0,7)===lastMonthKey&&e.category===cat).reduce((a,b)=>a+b.amount,0);
            const limitPrev=budgets[cat]||0;
            const rollover=limitPrev>0?Math.max(0,limitPrev-spentPrev):0;
            const spent=curMonthEntries.filter(e=>e.type==="expense"&&e.category===cat).reduce((a,b)=>a+b.amount,0);
            const limit=(budgets[cat]||0)+rollover;
            const pct=limit>0?Math.round((spent/limit)*100):0;
            const over=spent>limit&&limit>0;
            return (
              <Card key={cat} style={{border:over?"1.5px solid #FEE2E2":undefined}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
                  <div style={{width:8,height:8,borderRadius:2,background:CC[cat]||"#888",flexShrink:0}}/>
                  <p style={{margin:0,fontSize:13,fontWeight:600,color:"var(--text)",flex:1}}>{cat}</p>
                  {rollover>0&&<span style={{fontSize:9,padding:"2px 6px",borderRadius:99,background:"#EFF6FF",color:"#3B82F6",fontWeight:600}}>+{INR(rollover)} rollover</span>}
                  {over&&<div style={{display:"flex",alignItems:"center",gap:4,padding:"2px 8px",borderRadius:99,background:"#FEF2F2"}}><Ico n="warn" s={11} c="#EF4444"/><span style={{fontSize:10,color:"#EF4444",fontWeight:600}}>Over budget</span></div>}
                </div>
                <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:8}}>
                  <span style={{fontSize:11,color:"#6B7280",minWidth:50}}>Limit:</span>
                  <input type="number" value={budgets[cat]||""} onChange={e=>updBudget(cat,e.target.value)} placeholder="₹0" style={{flex:1,borderRadius:8,border:"1.5px solid var(--input-border)",padding:"6px 10px",fontSize:12,outline:"none",background:"var(--input-bg)",color:"var(--text)"}}/>
                  <span style={{fontSize:11,color:"#6B7280",minWidth:50}}>Spent: <strong style={{color:over?"#EF4444":"var(--text)"}}>{INR(spent)}</strong></span>
                </div>
                <PBar pct={pct} color={over?"#EF4444":CC[cat]||"#10B981"} bg="#F3F4F6" h={6}/>
                <div style={{display:"flex",justifyContent:"space-between",marginTop:4}}>
                  <span style={{fontSize:10,color:"#9CA3AF"}}>{pct}% used</span>
                  <span style={{fontSize:10,color:over?"#EF4444":"#10B981",fontWeight:500}}>{over?`${INR(spent-limit)} over`:`${INR(limit-spent)} left`}</span>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    );
  };

  const renderGoals = () => (
    <div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
        <p style={{margin:0,fontSize:12,fontWeight:600,color:"#6B7280",textTransform:"uppercase",letterSpacing:"0.07em"}}>Savings goals ({goals.length})</p>
        <button onClick={addGoal} style={{display:"flex",alignItems:"center",gap:5,fontSize:12,padding:"6px 14px",borderRadius:99,background:"#F59E0B",color:"#fff",border:"none",cursor:"pointer",fontWeight:600}}>
          <Ico n="plus" s={13} c="#fff"/> Add goal
        </button>
      </div>
      {goals.length===0?(
        <Card>
          <div style={{textAlign:"center",padding:"2rem"}}>
            <div style={{width:56,height:56,borderRadius:"50%",background:"#FFFBEB",margin:"0 auto 12px",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="target" s={26} c="#F59E0B"/></div>
            <p style={{margin:"0 0 6px",fontWeight:600,color:"var(--text)"}}>No goals yet</p>
            <p style={{margin:"0 0 16px",fontSize:12,color:"#6B7280"}}>Set savings goals — car, house, vacation, retirement</p>
            <button onClick={addGoal} style={{background:"#F59E0B",color:"#fff",border:"none",borderRadius:10,padding:"9px 24px",fontSize:13,fontWeight:600,cursor:"pointer"}}>Create first goal</button>
          </div>
        </Card>
      ):(
        <div style={{display:"flex",flexDirection:"column",gap:12}}>
          {goals.map((g,i)=>{
            const pct=Math.min(100,Math.round((g.saved/g.target)*100));
            const rem=Math.max(0,g.target-g.saved);
            const monthsLeft=rem>0&&monthlyTarget>0?Math.ceil(rem/Math.max(1,monthlyTarget)):null;
            const GC=[["#EDE9FE","#8B5CF6"],["#D1FAE5","#10B981"],["#DBEAFE","#3B82F6"],["#FEF3C7","#F59E0B"],["#FCE7F3","#EC4899"],["#F0FDF4","#22C55E"]][i%6];
            return (
              <div key={g.id} style={{background:`linear-gradient(135deg,${GC[0]},#fff)`,borderRadius:14,padding:"1rem 1.2rem",border:`1px solid ${GC[0]}`}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                  <input value={g.name} onChange={e=>updGoal(g.id,"name",e.target.value)} style={{fontSize:15,fontWeight:700,color:GC[1],background:"transparent",border:"none",outline:"none",flex:1,padding:0}}/>
                  <button onClick={()=>delGoal(g.id)} style={{width:26,height:26,borderRadius:6,background:"rgba(0,0,0,0.06)",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}} aria-label="Delete goal"><Ico n="x" s={12} c={GC[1]}/></button>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:10}}>
                  <div>
                    <label style={{fontSize:9,color:GC[1],display:"block",marginBottom:3,fontWeight:600,opacity:0.8,textTransform:"uppercase",letterSpacing:"0.05em"}}>Target</label>
                    <input type="number" value={g.target} onChange={e=>updGoal(g.id,"target",Number(e.target.value))} style={{width:"100%",boxSizing:"border-box",background:"rgba(255,255,255,0.7)",border:`1px solid ${GC[1]}33`,borderRadius:8,padding:"6px 10px",fontSize:12,outline:"none"}}/>
                  </div>
                  <div>
                    <label style={{fontSize:9,color:GC[1],display:"block",marginBottom:3,fontWeight:600,opacity:0.8,textTransform:"uppercase",letterSpacing:"0.05em"}}>Saved</label>
                    <input type="number" value={g.saved} onChange={e=>updGoal(g.id,"saved",Number(e.target.value))} style={{width:"100%",boxSizing:"border-box",background:"rgba(255,255,255,0.7)",border:`1px solid ${GC[1]}33`,borderRadius:8,padding:"6px 10px",fontSize:12,outline:"none"}}/>
                  </div>
                </div>
                <PBar pct={pct} color={GC[1]} bg={`${GC[1]}22`} h={8}/>
                <div style={{display:"flex",justifyContent:"space-between",marginTop:6,fontSize:11}}>
                  <span style={{color:GC[1],fontWeight:600}}>{pct}% · {INR(g.saved)} of {INR(g.target)}</span>
                  {pct>=100?<span style={{color:GC[1],fontWeight:700,display:"flex",alignItems:"center",gap:3}}><Ico n="check" s={12} c={GC[1]}/>Done!</span>
                    :monthsLeft?<span style={{color:GC[1],opacity:0.75}}>{INR(rem)} rem · ~{monthsLeft}mo</span>
                    :<span style={{color:GC[1],opacity:0.75}}>{INR(rem)} remaining</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderInvest = () => {
    const surplus=curMoIn-curMoOut;
    return (
      <div>
        {/* Risk Profile */}
        <Card style={{marginBottom:12}}>
          <p style={{margin:"0 0 10px",fontSize:11,fontWeight:600,color:"#6B7280",textTransform:"uppercase",letterSpacing:"0.07em"}}>Your risk profile</p>
          <div style={{display:"flex",gap:8,marginBottom:12}}>
            {[["low","#10B981","Conservative"],["medium","#F59E0B","Balanced"],["high","#EF4444","Aggressive"]].map(([v,c,l])=>(
              <button key={v} onClick={()=>upd(()=>({riskProfile:v}))} style={{flex:1,padding:"8px 6px",borderRadius:10,border:`2px solid`,borderColor:riskProfile===v?c:"var(--card-border)",background:riskProfile===v?c+"15":"var(--card-bg)",cursor:"pointer",transition:"all .15s"}}>
                <p style={{margin:"0 0 2px",fontSize:12,fontWeight:700,color:riskProfile===v?c:"var(--tab-inactive)"}}>{l}</p>
                <p style={{margin:0,fontSize:9,color:riskProfile===v?c+"bb":"var(--text-mut)",textTransform:"capitalize"}}>{v} risk</p>
              </button>
            ))}
          </div>
          <p style={{margin:"0 0 8px",fontSize:11,color:"#6B7280",fontWeight:500}}>Suggested allocation {surplus>0?`(monthly surplus: ${INR(surplus)})`:""}:</p>
          <div style={{display:"flex",flexDirection:"column",gap:6}}>
            {ALLOC[riskProfile].map(a=>(
              <div key={a.n}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                  <span style={{fontSize:12,color:"var(--text)",fontWeight:500}}>{a.n}</span>
                  <div style={{display:"flex",gap:8,alignItems:"center"}}>
                    <span style={{fontSize:12,fontWeight:700,color:a.c}}>{a.p}%</span>
                    {surplus>0&&<span style={{fontSize:11,color:"#6B7280"}}>{INR(surplus*a.p/100)}/mo</span>}
                  </div>
                </div>
                <PBar pct={a.p} color={a.c} bg="#F3F4F6" h={6}/>
              </div>
            ))}
          </div>
        </Card>

        {/* Calculators */}
        <Card style={{marginBottom:12}}>
          <div style={{display:"flex",gap:6,marginBottom:12,background:"var(--tab-bg)",borderRadius:10,padding:4}}>
            {[["sip","SIP Calculator"],["ef","Emergency Fund"]].map(([k,l])=>(
              <button key={k} onClick={()=>setCalcTab(k)} style={{flex:1,padding:"7px",borderRadius:8,border:"none",cursor:"pointer",fontSize:12,fontWeight:calcTab===k?600:400,background:calcTab===k?"var(--card-bg)":"transparent",color:calcTab===k?"#8B5CF6":"var(--tab-inactive)",boxShadow:calcTab===k?"0 1px 4px rgba(0,0,0,0.15)":undefined}}>{l}</button>
            ))}
          </div>
          {calcTab==="sip"?(<div> {[["Monthly SIP (₹)","monthly",500,100000,500],["Annual Return (%)","rate",1,30,1],["Duration (years)","years",1,40,1]].map(([l,k,mn,mx,st])=>(<div key={k} style={{marginBottom:10}}> <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}> <label style={{fontSize:11,color:"#6B7280",fontWeight:500}}>{l}</label> <span style={{fontSize:12,fontWeight:700,color:"#8B5CF6"}}>{k==="rate"?sipP[k]+"%":k==="years"?sipP[k]+" yrs":INR(sipP[k])}</span> </div> <div style={{display:"flex",alignItems:"center",gap:6}}> <button onClick={()=>setSipP(p=>({...p,[k]:Math.max(mn,p[k]-st)}))} style={{width:30,height:30,borderRadius:"50%",border:"1px solid var(--card-border)",background:"var(--card-bg)",color:"var(--text-sec)",fontSize:16,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>−</button> <input type="range" min={mn} max={mx} step={st} value={sipP[k]} onChange={e=>setSipP(p=>({...p,[k]:Number(e.target.value)}))} style={{"--thumb-color":"#8B5CF6",flex:1}}/> <button onClick={()=>setSipP(p=>({...p,[k]:Math.min(mx,p[k]+st)}))} style={{width:30,height:30,borderRadius:"50%",border:"1px solid var(--card-border)",background:"var(--card-bg)",color:"var(--text-sec)",fontSize:16,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>+</button> </div> </div> ))}
              <div style={{background:"var(--card-bg)",border:"1px solid var(--card-border)",borderRadius:12,padding:"1rem",marginTop:4}}>
                <p style={{margin:"0 0 8px",fontSize:11,color:"#8B5CF6",fontWeight:600,textTransform:"uppercase",letterSpacing:"0.06em"}}>Projection</p>
                <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8}}>
                  {[["Invested",INR(sipInvested),"var(--text)"],["Returns",INR(sipGain),"#10B981"],["Total",INR(sipResult),"#8B5CF6"]].map(([l,v,c])=>(
                    <div key={l}><p style={{margin:"0 0 2px",fontSize:9,color:"var(--text-mut)",textTransform:"uppercase",letterSpacing:"0.05em"}}>{l}</p><p style={{margin:0,fontSize:15,fontWeight:700,color:c}}>{v}</p></div>
                  ))}
                </div>
              </div>
            </div>
          ):(
            <div>
              <div style={{marginBottom:12}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                  <label style={{fontSize:11,color:"#6B7280",fontWeight:500}}>Monthly expenses</label>
                  <span style={{fontSize:12,fontWeight:700,color:"#10B981"}}>{INR(efP.monthly)}</span>
                </div>
                <input type="range" min={5000} max={200000} step={1000} value={efP.monthly} onChange={e=>setEfP({monthly:Number(e.target.value)})} style={{"--thumb-color":"#10B981",width:"100%"}}/>
              </div>
              <div style={{background:"var(--card-bg)",border:"1px solid var(--card-border)",borderRadius:12,padding:"1rem"}}>
                <p style={{margin:"0 0 6px",fontSize:11,color:"#10B981",fontWeight:600,textTransform:"uppercase",letterSpacing:"0.06em"}}>6-month emergency fund needed</p>
                <p style={{margin:"0 0 4px",fontSize:24,fontWeight:800,color:"#059669"}}>{INR(efNeeded)}</p>
                <p style={{margin:0,fontSize:11,color:"var(--text-sec)"}}>Keep in a liquid fund or savings account earning 4–6% p.a.</p>
              </div>
            </div>
          )}
        </Card>

        {/* Investment cards */}
        <p style={{margin:"0 0 10px",fontSize:11,fontWeight:600,color:"var(--text-sec)",textTransform:"uppercase",letterSpacing:"0.07em"}}>Investment options — India</p>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))",gap:10}}>
          {ICARD.map(c=>(
            <div key={c.t} style={{background:`linear-gradient(135deg,${c.c[0]},var(--card-bg))`,borderRadius:14,padding:"1rem",border:`1px solid ${c.c[0]}`}}>
              <div style={{display:"flex",gap:10,alignItems:"flex-start",marginBottom:8}}>
                <div style={{width:36,height:36,borderRadius:9,background:"var(--card-border)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                  <Ico n={c.ico} s={18} c={c.c[1]}/>
                </div>
                <div style={{flex:1}}>
                  <p style={{margin:"0 0 2px",fontSize:13,fontWeight:700,color:dark?"var(--text)":c.c[1]}}>{c.t}</p>
                  <span style={{fontSize:10,padding:"2px 7px",borderRadius:99,background:"var(--card-border)",color:c.c[1],fontWeight:600}}>{c.risk}</span>
                </div>
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6}}>
                {[["Returns",c.ret],["Duration",c.dur],["Best for",c.use],["Tax",c.tax]].map(([l,v])=>(
                  <div key={l} style={{background:"var(--card-bg)",borderRadius:8,padding:"6px 8px",border:"1px solid var(--card-border)"}}>
                    <p style={{margin:"0 0 1px",fontSize:9,color:c.c[1],fontWeight:600,opacity:0.7,textTransform:"uppercase",letterSpacing:"0.04em"}}>{l}</p>
                    <p style={{margin:0,fontSize:11,color:"var(--text)",fontWeight:500,lineHeight:1.3}}>{v}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderSettings = () => (
    <div>
      {/* Category add modal */}
      {showCatForm&&<div style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:"rgba(0,0,0,0.3)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:99999,padding:20}}>
        <div style={{background:"var(--card-bg)",borderRadius:16,padding:20,width:"100%",maxWidth:300,boxShadow:"0 10px 25px rgba(0,0,0,0.1)"}}>
          <p style={{margin:"0 0 10px",fontSize:14,fontWeight:700,color:"var(--text)"}}>Add Category</p>
          <input value={catForm.name} onChange={e=>setCatForm(f=>({...f,name:e.target.value}))} placeholder="Category name" autoFocus style={{width:"100%",boxSizing:"border-box",padding:"10px 12px",borderRadius:8,border:"1.5px solid var(--input-border)",fontSize:13,outline:"none",color:"var(--text)",background:"var(--input-bg)",marginBottom:10}}/>
          <div style={{display:"flex",gap:6,marginBottom:12,background:"var(--tab-bg)",borderRadius:10,padding:4}}>
            {[["expense","Expense"],["income","Income"]].map(([k,l])=><button key={k} onClick={()=>setCatForm(f=>({...f,type:k}))} style={{flex:1,padding:"6px 0",borderRadius:8,border:"none",fontSize:12,fontWeight:600,cursor:"pointer",background:catForm.type===k?"var(--card-bg)":"transparent",color:catForm.type===k?"var(--text)":"var(--text-sec)",transition:"all 0.15s"}}>{l}</button>)}
          </div>
          <div style={{display:"flex",gap:8}}>
            <button onClick={()=>{setShowCatForm(false);setCatForm({name:"",type:"expense"});}} style={{flex:1,padding:"9px",borderRadius:8,border:"1.5px solid var(--card-border)",background:"var(--card-bg)",color:"var(--text)",cursor:"pointer",fontSize:12,fontWeight:600}}>Cancel</button>
            <button onClick={()=>{const nm=catForm.name.trim();if(!nm)return;if(catForm.type==="income")upd(s=>({incomeCategories:[...s.incomeCategories,nm]}));else upd(s=>({expenseCategories:[...s.expenseCategories,nm]}));setShowCatForm(false);setCatForm({name:"",type:"expense"});showToast(nm+" added");}} style={{flex:2,padding:"9px",borderRadius:8,border:"none",background:"#22C55E",color:"#fff",cursor:"pointer",fontSize:12,fontWeight:600}}>Add</button>
          </div>
        </div>
      </div>}
      <Card style={{marginBottom:12}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
          <p style={{margin:0,fontSize:12,fontWeight:600,color:"var(--text-sec)",textTransform:"uppercase",letterSpacing:"0.07em"}}>Income Categories</p>
          <button onClick={()=>{setCatForm({name:"",type:"income"});setShowCatForm(true);}} style={{fontSize:11,padding:"5px 12px",borderRadius:99,border:"1px solid var(--card-border)",background:"var(--card-bg)",color:"var(--text-sec)",cursor:"pointer"}}>+ Add</button>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:6}}>
          {ic.map((c,i)=>(
            <div key={c} style={{display:"flex",alignItems:"center",gap:8}}>
              {editCat?.type==="income"&&editCat?.index===i?(
                <input value={editCat.buffer} onChange={ev=>setEditCat(e=>({...e,buffer:ev.target.value}))} autoFocus style={{flex:1,borderRadius:8,border:"1.5px solid var(--input-border)",padding:"6px 10px",fontSize:12,background:"var(--input-bg)",color:"var(--text)",outline:"none"}}/>
              ):(
                <span style={{flex:1,fontSize:13,color:"var(--text)",padding:"6px 0"}}>{c}</span>
              )}
              {editCat?.type==="income"&&editCat?.index===i?(
                <button onClick={()=>{const nm=editCat.buffer.trim();if(nm&&nm!==c)upd(s=>({incomeCategories:s.incomeCategories.map((x,j)=>j===i?nm:x)}));setEditCat(null);}} style={{width:26,height:26,borderRadius:6,background:"#D1FAE5",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="check" s={11} c="#059669"/></button>
              ):(
                <button onClick={()=>setEditCat({type:"income",index:i,buffer:c})} style={{width:26,height:26,borderRadius:6,border:"1px solid var(--card-border)",background:"var(--card-bg)",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="edit" s={10} c="var(--text-sec)"/></button>
              )}
              <button onClick={()=>{if(ic.length>1)setConf({title:"Delete Category",msg:`Delete "${c}"?`,onConfirm:()=>{upd(s=>({incomeCategories:s.incomeCategories.filter((_,j)=>j!==i)}));setEditCat(null);setConf(null);}});}} style={{width:26,height:26,borderRadius:6,background:"#FEE2E2",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="x" s={11} c="#EF4444"/></button>
            </div>
          ))}
        </div>
      </Card>
      <Card style={{marginBottom:12}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
          <p style={{margin:0,fontSize:12,fontWeight:600,color:"var(--text-sec)",textTransform:"uppercase",letterSpacing:"0.07em"}}>Expense Categories</p>
          <button onClick={()=>{setCatForm({name:"",type:"expense"});setShowCatForm(true);}} style={{fontSize:11,padding:"5px 12px",borderRadius:99,border:"1px solid var(--card-border)",background:"var(--card-bg)",color:"var(--text-sec)",cursor:"pointer"}}>+ Add</button>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:6}}>
          {ec.map((c,i)=>(
            <div key={c} style={{display:"flex",alignItems:"center",gap:8}}>
              {editCat?.type==="expense"&&editCat?.index===i?(
                <input value={editCat.buffer} onChange={ev=>setEditCat(e=>({...e,buffer:ev.target.value}))} autoFocus style={{flex:1,borderRadius:8,border:"1.5px solid var(--input-border)",padding:"6px 10px",fontSize:12,background:"var(--input-bg)",color:"var(--text)",outline:"none"}}/>
              ):(
                <span style={{flex:1,fontSize:13,color:"var(--text)",padding:"6px 0"}}>{c}</span>
              )}
              {editCat?.type==="expense"&&editCat?.index===i?(
                <button onClick={()=>{const nm=editCat.buffer.trim();if(nm&&nm!==c)upd(s=>({expenseCategories:s.expenseCategories.map((x,j)=>j===i?nm:x)}));setEditCat(null);}} style={{width:26,height:26,borderRadius:6,background:"#D1FAE5",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="check" s={11} c="#059669"/></button>
              ):(
                <button onClick={()=>setEditCat({type:"expense",index:i,buffer:c})} style={{width:26,height:26,borderRadius:6,border:"1px solid var(--card-border)",background:"var(--card-bg)",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="edit" s={10} c="var(--text-sec)"/></button>
              )}
              <button onClick={()=>{if(ec.length>1)setConf({title:"Delete Category",msg:`Delete "${c}"?`,onConfirm:()=>{upd(s=>({expenseCategories:s.expenseCategories.filter((_,j)=>j!==i)}));setEditCat(null);setConf(null);}});}} style={{width:26,height:26,borderRadius:6,background:"#FEE2E2",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="x" s={11} c="#EF4444"/></button>
            </div>
          ))}
        </div>
      </Card>
      <Card style={{marginBottom:12}}>
        <p style={{margin:"0 0 12px",fontSize:12,fontWeight:600,color:"var(--text-sec)",textTransform:"uppercase",letterSpacing:"0.07em"}}>🔐 App PIN</p>
        {savedPin ? (
          <div>
            <p style={{fontSize:13,color:"var(--text-sec)",margin:"0 0 10px"}}>PIN is currently set.</p>
            <button onClick={()=>{clearPin();showToast("PIN removed");}} style={{padding:"8px 16px",borderRadius:8,background:"#FEE2E2",color:"#EF4444",border:"none",cursor:"pointer",fontSize:12,fontWeight:600}}>Remove PIN</button>
          </div>
        ):(
          <button onClick={()=>{setPinMode("set");setPinInput("");setPinConfirm("");setPinErr("");setLocked(true);}} style={{padding:"8px 16px",borderRadius:8,background:"#EDE9FE",color:"#8B5CF6",border:"none",cursor:"pointer",fontSize:12,fontWeight:600}}>Set PIN</button>
        )}
      </Card>

    </div>
  );

  // ── LOANS / DEBT TRACKER (with edit, EMI calc, date reminders) ──────────
  const renderLoans = () => {
    function resetLoanForm(){setLoanForm({name:"",total:0,rate:0,tenure:0,emi:0,paid:0,nextDate:"",completed:false});setEditLoanId(null);}
    function addLoan(){
      if(!loanForm.name||loanForm.total<=0) return;
      const emi = loanForm.emi>0?loanForm.emi:Math.round(calcEMI(loanForm.total,loanForm.rate,loanForm.tenure));
      const newLoan = {...loanForm,emi,id:editLoanId||Date.now()};
      if(editLoanId) saveLoans(loans.map(l=>l.id===editLoanId?newLoan:l));
      else saveLoans([...loans,newLoan]);
      resetLoanForm();setShowLoanForm(false);
      showToast(editLoanId?"Loan updated":"Loan added");
    }
    function delLoan(id){setConf({msg:"Delete this loan record?",onConfirm:()=>{saveLoans(loans.filter(l=>l.id!==id));setConf(null);}});}
    function toggleLoanCompleted(id){saveLoans(loans.map(l=>l.id===id?{...l,completed:!l.completed}:l));}
    function openEditLoan(l){setLoanForm({name:l.name,total:l.total,rate:l.rate,tenure:l.tenure,emi:l.emi,paid:l.paid,nextDate:l.nextDate||"",completed:l.completed||false});setEditLoanId(l.id);setShowLoanForm(true);}
    // Check for upcoming EMI dates
    const emiReminders = reminders.filter(r=>r.type==="EMI");
    return (
      <div>
        {emiReminders.length>0&&<Card style={{marginBottom:12,background:"#FFFBEB",border:"1px solid #F59E0B"}}>
          <p style={{margin:0,fontSize:12,fontWeight:600,color:"#D97706"}}>🔔 EMI Due Soon</p>
          {emiReminders.map((r,i)=><p key={i} style={{margin:"4px 0 0",fontSize:11,color:"var(--text-sec)"}}>{r.name}: {INR(r.amt)} {r.days===0?"today":`in ${r.days}d`} ({r.date.toISOString().slice(0,10)})</p>)}
        </Card>}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
          <p style={{margin:0,fontSize:12,fontWeight:600,color:"var(--text-sec)",textTransform:"uppercase",letterSpacing:"0.07em"}}>Loans & Debts ({loans.length})</p>
          <button onClick={()=>{resetLoanForm();setShowLoanForm(true);}} style={{display:"flex",alignItems:"center",gap:5,fontSize:12,padding:"6px 14px",borderRadius:99,background:"#F97316",color:"#fff",border:"none",cursor:"pointer",fontWeight:600}}><Ico n="plus" s={13} c="#fff"/> Add</button>
        </div>
        {showLoanForm&&<Card style={{marginBottom:12}}>
          <p style={{margin:"0 0 8px",fontSize:13,fontWeight:700,color:"var(--text)"}}>{editLoanId?"Edit Loan":"Add Loan"}</p>
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            <input value={loanForm.name} onChange={e=>setLoanForm(f=>({...f,name:e.target.value}))} placeholder="Loan name (e.g. Home Loan)" style={{padding:"8px 10px",borderRadius:8,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
              {[{k:"total",l:"Total (₹)"},{k:"rate",l:"Rate (%)"},{k:"tenure",l:"Tenure (mo)"}].map(f=><div key={f.k}><label style={{fontSize:9,fontWeight:700,color:"var(--text-mut)",display:"block",marginBottom:2}}>{f.l}</label><input type="number" value={loanForm[f.k]} onChange={e=>{const v={...loanForm,[f.k]:Number(e.target.value)};if(f.k==="rate"||f.k==="total"||f.k==="tenure"){const e2=v.rate>0&&v.tenure>0&&v.total>0?calcEMI(v.total,v.rate,v.tenure):v.emi;setLoanForm({...v,emi:e2});}else setLoanForm(v);}} style={{width:"100%",boxSizing:"border-box",padding:"6px 8px",borderRadius:6,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/></div>)}
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
              <div><label style={{fontSize:9,fontWeight:700,color:"var(--text-mut)",display:"block",marginBottom:2}}>EMI (₹) — auto-calc</label><input type="number" value={loanForm.emi} onChange={e=>setLoanForm(p=>({...p,emi:Number(e.target.value)}))} style={{width:"100%",boxSizing:"border-box",padding:"6px 8px",borderRadius:6,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/></div>
              <div><label style={{fontSize:9,fontWeight:700,color:"var(--text-mut)",display:"block",marginBottom:2}}>Amount Paid (₹)</label><input type="number" value={loanForm.paid} onChange={e=>setLoanForm(p=>({...p,paid:Number(e.target.value)}))} style={{width:"100%",boxSizing:"border-box",padding:"6px 8px",borderRadius:6,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/></div>
            </div>
            <div><label style={{fontSize:9,fontWeight:700,color:"var(--text-mut)",display:"block",marginBottom:2}}>Next EMI Date (for reminders)</label><input type="date" value={loanForm.nextDate} onChange={e=>setLoanForm(p=>({...p,nextDate:e.target.value}))} style={{width:"100%",boxSizing:"border-box",padding:"6px 8px",borderRadius:6,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/></div>
            {loanForm.rate>0&&loanForm.total>0&&loanForm.tenure>0&&<div style={{background:"#FFF7ED",borderRadius:8,padding:"8px",fontSize:11,color:"#D97706"}}>💡 Calculated EMI: <strong>{INR(calcEMI(loanForm.total,loanForm.rate,loanForm.tenure))}</strong>/mo for {loanForm.tenure} months</div>}
            <div style={{display:"flex",gap:8}}>
              <button onClick={()=>{setShowLoanForm(false);resetLoanForm();}} style={{flex:1,padding:"8px",borderRadius:8,border:"1.5px solid var(--card-border)",background:"var(--card-bg)",color:"var(--text)",cursor:"pointer",fontSize:12,fontWeight:600}}>Cancel</button>
              <button onClick={addLoan} style={{flex:2,padding:"8px",borderRadius:8,border:"none",background:"#F97316",color:"#fff",cursor:"pointer",fontSize:12,fontWeight:600}}>{editLoanId?"Update":"Add"} Loan</button>
            </div>
          </div>
        </Card>}
        {(()=>{
          const activeLoans = loans.filter(l=>!l.completed);
          const completedLoans = loans.filter(l=>l.completed);
          if(loans.length===0) return <Card><div style={{textAlign:"center",padding:"2rem"}}><Ico n="debt" s={30} c="var(--text-mut)"/><p style={{margin:"8px 0 0",fontSize:13,color:"var(--text-sec)"}}>No loans tracked. Add your first loan or debt above.</p></div></Card>;
          return <div>
            {activeLoans.map(l=>{
              const pct=l.total>0?Math.min(100,Math.round((l.paid/l.total)*100)):0;
              const rem=l.total-l.paid;
              const calcEmi = l.emi>0?l.emi:calcEMI(l.total,l.rate,l.tenure);
              const dueSoon = l.nextDate?(()=>{const d=new Date(l.nextDate);const diff=Math.ceil((d-new Date())/(86400000));return diff>=0&&diff<=7;})():false;
              return <Card key={l.id} style={{marginBottom:8,border:dueSoon?"1.5px solid #F59E0B":undefined}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                  <p style={{margin:0,fontSize:14,fontWeight:700,color:"var(--text)"}}>{l.name}{dueSoon&&<span style={{marginLeft:6,fontSize:9,background:"#FEF3C7",color:"#D97706",padding:"2px 6px",borderRadius:99}}>Due</span>}</p>
                  <div style={{display:"flex",gap:4}}>
                    <button onClick={()=>openEditLoan(l)} style={{width:26,height:26,borderRadius:6,border:"1px solid var(--card-border)",background:"var(--card-bg)",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="edit" s={11} c="var(--text-sec)"/></button>
                    <button onClick={()=>toggleLoanCompleted(l.id)} title="Mark completed" style={{width:26,height:26,borderRadius:6,background:"#D1FAE5",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="check" s={11} c="#059669"/></button>
                    <button onClick={()=>delLoan(l.id)} style={{width:26,height:26,borderRadius:6,background:"#FEE2E2",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="x" s={11} c="#EF4444"/></button>
                  </div>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:4,marginBottom:6}}>
                  {[{l:"Total",v:INR(l.total)},{l:"Rate",v:l.rate+"%"},{l:"EMI",v:INR(calcEmi)},{l:"Left",v:INR(rem)}].map(d=><div key={d.l}><p style={{margin:0,fontSize:9,color:"var(--text-mut)",textTransform:"uppercase"}}>{d.l}</p><p style={{margin:0,fontSize:12,fontWeight:600,color:"var(--text)"}}>{d.v}</p></div>)}
                </div>
                <PBar pct={pct} color={pct>=50?"#10B981":"#F97316"} h={6}/>
                <div style={{display:"flex",justifyContent:"space-between",marginTop:4}}>
                  <span style={{fontSize:10,color:"var(--text-sec)"}}>{pct}% paid · {INR(l.paid)} of {INR(l.total)}</span>
                  {l.nextDate&&<span style={{fontSize:10,color:"var(--text-mut)"}}>📅 {l.nextDate}</span>}
                </div>
              </Card>;
            })}
            {completedLoans.length>0&&<>
              <p style={{fontSize:10,fontWeight:600,color:"var(--text-mut)",margin:"12px 0 4px",textTransform:"uppercase"}}>✅ Completed ({completedLoans.length})</p>
              {completedLoans.map(l=><Card key={l.id} style={{marginBottom:8,opacity:0.55}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                  <p style={{margin:0,fontSize:13,fontWeight:600,color:"var(--text-sec)",textDecoration:"line-through"}}>{l.name}</p>
                  <div style={{display:"flex",gap:4}}>
                    <button onClick={()=>toggleLoanCompleted(l.id)} title="Reopen" style={{width:26,height:26,borderRadius:6,background:"#FEF3C7",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="reset" s={11} c="#D97706"/></button>
                    <button onClick={()=>delLoan(l.id)} style={{width:26,height:26,borderRadius:6,background:"#FEE2E2",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="x" s={11} c="#EF4444"/></button>
                  </div>
                </div>
                <div style={{display:"flex",gap:12,fontSize:11,color:"var(--text-sec)"}}>
                  <span>Total: {INR(l.total)}</span>
                  <span>Paid: {INR(l.paid)}</span>
                </div>
              </Card>)}
            </>}
          </div>;
        })()}
      </div>
    );
  };

  // ── NET WORTH TRACKER (dropdown types, SIP recurring, reminders) ────────
  const renderNetWorth = () => {
    const NW_ASSET_OPTS = ["Savings A/C","PPF","EPF","Stocks","Fixed Deposit","SGB / Gold","NPS","Real Estate","Vehicle","Emergency Fund"];
    const NW_LIAB_OPTS = ["Credit Card","Personal Loan","Home Loan","Vehicle Loan","Education Loan"];
    const NW_SIP_OPTS = ["Mutual Fund (SIP)","PPF","ELSS","NPS","SGB","Index Fund","Other"];
    function calcSIPValue(v,monthly,rate,start){
      if(!start) return v;
      const months = Math.max(0, Math.floor((new Date()-new Date(start))/(86400000*30.4)));
      const r=rate/12/100;
      const fv=v;
      const fvC = monthly>0 ? (r===0? monthly*months : monthly*((Math.pow(1+r,months)-1)/r)) : 0;
      return fv+fvC;
    }
    function addNwItem(){
      const nm = nwForm.custom ? nwForm.name.trim() : nwForm.name;
      if(!nm||nwForm.value<=0) return;
      const item = {...nwForm,name:nm,id:editNwId||Date.now()};
      if(editNwId) saveNetWorth(netWorthItems.map(i=>i.id===editNwId?item:i));
      else saveNetWorth([...netWorthItems,item]);
      setNwForm({name:"",value:0,type:"asset",custom:false});setEditNwId(null);setShowNwForm(false);
      showToast((nwForm.type==="asset"?"Asset":"Liability")+(editNwId?" updated":" added"));
    }
    function addSipItem(){
      const nm = sipForm.custom ? sipForm.name.trim() : sipForm.name;
      if(!nm||sipForm.monthly<=0) return;
      const existing = editNwId && netWorthItems.find(i=>i.id===editNwId);
      const item = {...sipForm,name:nm,type:"asset",closed:existing?existing.closed||false:false,id:editNwId||Date.now()};
      if(editNwId) saveNetWorth(netWorthItems.map(i=>i.id===editNwId?item:i));
      else saveNetWorth([...netWorthItems,item]);
      setSipForm({name:"",monthly:0,rate:7,startDate:today.toISOString().slice(0,10),value:0,custom:false});setEditNwId(null);setShowSipForm(false);
      showToast("SIP"+(editNwId?" updated":" added"));
    }
    function delNwItem(id){setConf({msg:"Delete this item?",onConfirm:()=>{saveNetWorth(netWorthItems.filter(i=>i.id!==id));setConf(null);}});}
    function toggleSipClosed(id){saveNetWorth(netWorthItems.map(i=>i.id===id?{...i,closed:!i.closed}:i));}
    function openEditNw(i){
      if(i.monthly>0){
        setSipForm({name:i.name,monthly:i.monthly||0,rate:i.rate||7,startDate:i.startDate||today.toISOString().slice(0,10),value:i.value||0,custom:!NW_SIP_OPTS.includes(i.name)});
        setEditNwId(i.id);setShowSipForm(true);
      } else {
        const eOpts = i.type==="asset"?NW_ASSET_OPTS:NW_LIAB_OPTS;
        setNwForm({name:i.name,value:i.value,type:i.type,custom:!eOpts.includes(i.name)});
        setEditNwId(i.id);setShowNwForm(true);
      }
    }
    const nwOpts = nwForm.type==="asset"?NW_ASSET_OPTS:NW_LIAB_OPTS;
    const sipOpts = NW_SIP_OPTS;
    const assets = netWorthItems.filter(i=>i.type==="asset"&&!(i.monthly>0));
    const sipItems = netWorthItems.filter(i=>i.type==="asset"&&i.monthly>0);
    const activeSips = sipItems.filter(i=>!i.closed);
    const closedSips = sipItems.filter(i=>i.closed);
    const liabilities = netWorthItems.filter(i=>i.type==="liability");
    const totalAssets = assets.reduce((a,i)=>a+i.value,0) + activeSips.reduce((a,i)=>a+calcSIPValue(i.value,i.monthly||0,i.rate||0,i.startDate),0) + closedSips.reduce((a,i)=>a+i.value,0);
    const totalLiab = liabilities.reduce((a,i)=>a+i.value,0);
    const nwTotal = totalAssets-totalLiab;
    const sipReminders = reminders.filter(r=>r.type==="SIP");
    const nwSelVal = !nwForm.name?"":(nwForm.custom?"__custom":(nwOpts.includes(nwForm.name)?nwForm.name:"__custom"));
    const sipSelVal = !sipForm.name?"":(sipForm.custom?"__custom":(sipOpts.includes(sipForm.name)?sipForm.name:"__custom"));
    return (
      <div>
        {sipReminders.length>0&&<Card style={{marginBottom:12,background:"#EFF6FF",border:"1px solid #3B82F6"}}>
          <p style={{margin:0,fontSize:12,fontWeight:600,color:"#1D4ED8"}}>🔔 SIP / Contribution Due</p>
          {sipReminders.map((r,i)=><p key={i} style={{margin:"4px 0 0",fontSize:11,color:"var(--text-sec)"}}>{r.name}: {INR(r.amt)} {r.days===0?"today":`in ${r.days}d`} ({r.date.toISOString().slice(0,10)})</p>)}
        </Card>}
        <Card style={{marginBottom:12,background:"linear-gradient(135deg,#D1FAE5,var(--card-bg))"}}>
          <p style={{margin:"0 0 4px",fontSize:11,color:"var(--text-sec)",textTransform:"uppercase",letterSpacing:"0.06em"}}>Net Worth</p>
          <p style={{margin:0,fontSize:28,fontWeight:800,color:nwTotal>=0?"#059669":"#DC2626"}}>{sINR(nwTotal)}</p>
          <div style={{display:"flex",gap:16,marginTop:6}}>
            <span style={{fontSize:12,color:"#059669",fontWeight:600}}>Assets: {INR(totalAssets)}</span>
            <span style={{fontSize:12,color:"#DC2626",fontWeight:600}}>Liabilities: {INR(totalLiab)}</span>
          </div>
        </Card>
        {/* Assets & Liabilities (one-time) */}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
          <p style={{margin:0,fontSize:12,fontWeight:600,color:"var(--text-sec)",textTransform:"uppercase",letterSpacing:"0.07em"}}>Assets & Liabilities</p>
          <button onClick={()=>{setNwForm({name:"",value:0,type:"asset",custom:false});setEditNwId(null);setShowNwForm(true);}} style={{display:"flex",alignItems:"center",gap:5,fontSize:12,padding:"6px 14px",borderRadius:99,background:"#22C55E",color:"#fff",border:"none",cursor:"pointer",fontWeight:600}}><Ico n="plus" s={13} c="#fff"/> Add</button>
        </div>
        {showNwForm&&<Card style={{marginBottom:12}}>
          <p style={{margin:"0 0 8px",fontSize:13,fontWeight:700,color:"var(--text)"}}>{editNwId?"Edit Item":"Add Item"}</p>
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            <select value={nwSelVal} onChange={e=>{const v=e.target.value;if(v==="__custom"){setNwForm(f=>({...f,custom:true,name:""}))}else{setNwForm(f=>({...f,custom:false,name:v}))}}} style={{padding:"8px 10px",borderRadius:8,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}>
              <option value="">Select {nwForm.type} type…</option>
              {nwOpts.map(o=><option key={o}>{o}</option>)}
              <option value="__custom">+ Other (custom name)</option>
            </select>
            {nwForm.custom&&<input value={nwForm.name} onChange={e=>setNwForm(f=>({...f,name:e.target.value}))} placeholder={"Custom "+(nwForm.type==="asset"?"asset":"liability")+" name"} style={{padding:"8px 10px",borderRadius:8,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/>}
            <div style={{display:"flex",gap:8}}>
              {["asset","liability"].map(t=><button key={t} onClick={()=>setNwForm(f=>({...f,type:t,custom:false,name:""}))} style={{flex:1,padding:"7px",borderRadius:8,border:"1.5px solid",fontSize:12,fontWeight:600,cursor:"pointer",textTransform:"capitalize",borderColor:nwForm.type===t?(t==="asset"?"#22C55E":"#EF4444"):"var(--card-border)",background:nwForm.type===t?(t==="asset"?"#F0FDF4":"#FEF2F2"):"var(--card-bg)",color:nwForm.type===t?"var(--text)":"var(--text-sec)"}}>{t}</button>)}
            </div>
            <input type="number" value={nwForm.value||""} onChange={e=>setNwForm(f=>({...f,value:Number(e.target.value)}))} placeholder="Current Value (₹)" style={{padding:"8px 10px",borderRadius:8,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/>
            <div style={{display:"flex",gap:8}}>
              <button onClick={()=>{setShowNwForm(false);setEditNwId(null);setNwForm({name:"",value:0,type:"asset",custom:false});}} style={{flex:1,padding:"8px",borderRadius:8,border:"1.5px solid var(--card-border)",background:"var(--card-bg)",color:"var(--text)",cursor:"pointer",fontSize:12,fontWeight:600}}>Cancel</button>
              <button onClick={addNwItem} style={{flex:2,padding:"8px",borderRadius:8,border:"none",background:"#22C55E",color:"#fff",cursor:"pointer",fontSize:12,fontWeight:600}}>{editNwId?"Update":"Add"} {nwForm.type==="asset"?"Asset":"Liability"}</button>
            </div>
          </div>
        </Card>}
        {/* SIP / Recurring Investments */}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10,marginTop:16}}>
          <p style={{margin:0,fontSize:12,fontWeight:600,color:"var(--text-sec)",textTransform:"uppercase",letterSpacing:"0.07em"}}>SIP / Recurring Investments</p>
          <button onClick={()=>{setSipForm({name:"",monthly:0,rate:7,startDate:today.toISOString().slice(0,10),value:0,custom:false});setEditNwId(null);setShowSipForm(true);}} style={{display:"flex",alignItems:"center",gap:5,fontSize:12,padding:"6px 14px",borderRadius:99,background:"#3B82F6",color:"#fff",border:"none",cursor:"pointer",fontWeight:600}}><Ico n="plus" s={13} c="#fff"/> Add SIP</button>
        </div>
        {showSipForm&&<Card style={{marginBottom:12}}>
          <p style={{margin:"0 0 8px",fontSize:13,fontWeight:700,color:"var(--text)"}}>{editNwId?"Edit SIP":"Add SIP"}</p>
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            <select value={sipSelVal} onChange={e=>{const v=e.target.value;if(v==="__custom"){setSipForm(f=>({...f,custom:true,name:""}))}else{setSipForm(f=>({...f,custom:false,name:v}))}}} style={{padding:"8px 10px",borderRadius:8,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}>
              <option value="">Select SIP type…</option>
              {sipOpts.map(o=><option key={o}>{o}</option>)}
              <option value="__custom">+ Other (custom name)</option>
            </select>
            {sipForm.custom&&<input value={sipForm.name} onChange={e=>setSipForm(f=>({...f,name:e.target.value}))} placeholder="Custom SIP name" style={{padding:"8px 10px",borderRadius:8,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/>}
            <input type="number" value={sipForm.monthly||""} onChange={e=>setSipForm(f=>({...f,monthly:Number(e.target.value)}))} placeholder="Monthly Contribution (₹)" style={{padding:"8px 10px",borderRadius:8,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
              <input type="number" value={sipForm.rate||""} onChange={e=>setSipForm(f=>({...f,rate:Number(e.target.value)}))} placeholder="Exp. return %" style={{padding:"6px 8px",borderRadius:6,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/>
              <input type="number" value={sipForm.value||""} onChange={e=>setSipForm(f=>({...f,value:Number(e.target.value)}))} placeholder="Current value (₹)" style={{padding:"6px 8px",borderRadius:6,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/>
            </div>
            <input type="date" value={sipForm.startDate} onChange={e=>setSipForm(f=>({...f,startDate:e.target.value}))} style={{padding:"6px 8px",borderRadius:6,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/>
            <div style={{display:"flex",gap:8}}>
              <button onClick={()=>{setShowSipForm(false);setEditNwId(null);setSipForm({name:"",monthly:0,rate:7,startDate:today.toISOString().slice(0,10),value:0,custom:false});}} style={{flex:1,padding:"8px",borderRadius:8,border:"1.5px solid var(--card-border)",background:"var(--card-bg)",color:"var(--text)",cursor:"pointer",fontSize:12,fontWeight:600}}>Cancel</button>
              <button onClick={addSipItem} style={{flex:2,padding:"8px",borderRadius:8,border:"none",background:"#3B82F6",color:"#fff",cursor:"pointer",fontSize:12,fontWeight:600}}>{editNwId?"Update":"Add"} SIP</button>
            </div>
          </div>
        </Card>}
        {netWorthItems.length===0?(
          <Card><div style={{textAlign:"center",padding:"2rem",color:"var(--text-mut)"}}><p style={{margin:0,fontSize:13}}>Add assets, liabilities, and SIPs to track net worth.</p></div></Card>
        ):<div style={{display:"flex",flexDirection:"column",gap:8}}>
          {assets.length>0&&<><p style={{fontSize:11,fontWeight:700,color:"#059669",margin:"0 0 4px",textTransform:"uppercase"}}>Assets ({assets.length})</p>{assets.map(i=><Card key={i.id} style={{borderLeft:"4px solid #22C55E",padding:"12px"}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><div><p style={{margin:0,fontSize:13,fontWeight:600,color:"var(--text)"}}>{i.name}</p><p style={{margin:"2px 0 0",fontSize:10,color:"var(--text-sec)"}}>One-time asset</p></div><div style={{display:"flex",alignItems:"center",gap:6}}><span style={{fontSize:15,fontWeight:700,color:"#059669"}}>{INR(i.value)}</span><button onClick={()=>openEditNw(i)} style={{width:24,height:24,borderRadius:6,background:"#EFF6FF",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="edit" s={10} c="#3B82F6"/></button><button onClick={()=>delNwItem(i.id)} style={{width:24,height:24,borderRadius:6,background:"#FEE2E2",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="x" s={10} c="#EF4444"/></button></div></div></Card>)}</>}
          {activeSips.length>0&&<><p style={{fontSize:11,fontWeight:700,color:"#2563EB",margin:"8px 0 4px",textTransform:"uppercase"}}>SIP / Recurring ({activeSips.length})</p>{activeSips.map(i=><Card key={i.id} style={{borderLeft:"4px solid #3B82F6",padding:"12px"}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><div><p style={{margin:0,fontSize:13,fontWeight:600,color:"var(--text)"}}>{i.name}</p><p style={{margin:"2px 0 0",fontSize:10,color:"var(--text-sec)"}}>{INR(i.monthly)}/mo · {i.rate||0}%</p></div><div style={{display:"flex",alignItems:"center",gap:6}}><span style={{fontSize:15,fontWeight:700,color:"#2563EB"}}>{INR(calcSIPValue(i.value,i.monthly,i.rate,i.startDate))}</span><button onClick={()=>openEditNw(i)} style={{width:24,height:24,borderRadius:6,background:"#EFF6FF",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="edit" s={10} c="#3B82F6"/></button><button onClick={()=>toggleSipClosed(i.id)} title="Close SIP" style={{width:24,height:24,borderRadius:6,background:"#D1FAE5",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="check" s={10} c="#059669"/></button><button onClick={()=>delNwItem(i.id)} style={{width:24,height:24,borderRadius:6,background:"#FEE2E2",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="x" s={10} c="#EF4444"/></button></div></div></Card>)}</>}
          {closedSips.length>0&&<><p style={{fontSize:10,fontWeight:600,color:"var(--text-mut)",margin:"8px 0 4px",textTransform:"uppercase"}}>Closed SIPs ({closedSips.length})</p>{closedSips.map(i=><Card key={i.id} style={{borderLeft:"4px solid #9CA3AF",padding:"12px",opacity:0.55}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><div><p style={{margin:0,fontSize:13,fontWeight:600,color:"var(--text-sec)",textDecoration:"line-through"}}>{i.name}</p><p style={{margin:"2px 0 0",fontSize:10,color:"var(--text-mut)"}}>{INR(i.monthly)}/mo closed</p></div><div style={{display:"flex",alignItems:"center",gap:6}}><span style={{fontSize:14,fontWeight:600,color:"var(--text-mut)"}}>{INR(i.value)}</span><button onClick={()=>toggleSipClosed(i.id)} title="Reopen" style={{width:24,height:24,borderRadius:6,background:"#D1FAE5",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="reset" s={10} c="#059669"/></button><button onClick={()=>delNwItem(i.id)} style={{width:24,height:24,borderRadius:6,background:"#FEE2E2",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="x" s={10} c="#EF4444"/></button></div></div></Card>)}</>}
          {liabilities.length>0&&<><p style={{fontSize:11,fontWeight:700,color:"#DC2626",margin:"8px 0 4px",textTransform:"uppercase"}}>Liabilities ({liabilities.length})</p>{liabilities.map(i=><Card key={i.id} style={{borderLeft:"4px solid #EF4444",padding:"12px"}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><div><p style={{margin:0,fontSize:13,fontWeight:600,color:"var(--text)"}}>{i.name}</p><p style={{margin:"2px 0 0",fontSize:10,color:"var(--text-sec)"}}>Liability</p></div><div style={{display:"flex",alignItems:"center",gap:6}}><span style={{fontSize:15,fontWeight:700,color:"#DC2626"}}>−{INR(i.value)}</span><button onClick={()=>openEditNw(i)} style={{width:24,height:24,borderRadius:6,background:"#FEE2E2",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="edit" s={10} c="#EF4444"/></button><button onClick={()=>delNwItem(i.id)} style={{width:24,height:24,borderRadius:6,background:"#FEE2E2",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="x" s={10} c="#EF4444"/></button></div></div></Card>)}</>}
        </div>}
      </div>
    );
  };

  // ── TAX CALCULATOR (India) ───────────────────────────────────────────────
  const renderTaxCalc = () => {
    const annualIncome = entries.filter(e=>e.type==="income").reduce((a,b)=>a+b.amount,0);
    const taxableIncome = Math.max(0, annualIncome - (taxRegime==="old"?Math.min(ded80C,150000)+ded80D+otherDed:0));
    function calcTaxNew(inc){
      if(inc<=300000) return 0;
      if(inc<=600000) return (inc-300000)*0.05;
      if(inc<=900000) return 15000+(inc-600000)*0.1;
      if(inc<=1200000) return 45000+(inc-900000)*0.15;
      if(inc<=1500000) return 90000+(inc-1200000)*0.2;
      return 150000+(inc-1500000)*0.3;
    }
    function calcTaxOld(inc){
      if(inc<=250000) return 0;
      if(inc<=500000) return (inc-250000)*0.05;
      if(inc<=1000000) return 12500+(inc-500000)*0.2;
      return 12500+100000+(inc-1000000)*0.3;
    }
    const taxAmt = taxRegime==="new"?calcTaxNew(taxableIncome):calcTaxOld(taxableIncome);
    const cess = Math.round(taxAmt*0.04);
    const totalTax = taxAmt+cess;
    return (
      <Card style={{marginBottom:12}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
          <Ico n="calc" s={16} c="#8B5CF6"/><p style={{margin:0,fontSize:13,fontWeight:700,color:"var(--text)"}}>Tax Calculator (India)</p>
        </div>
        <div style={{display:"flex",gap:6,marginBottom:12,background:"var(--tab-bg)",borderRadius:10,padding:4}}>
          {[["new","New Regime"],["old","Old Regime"]].map(([k,l])=>(
            <button key={k} onClick={()=>setTaxRegime(k)} style={{flex:1,padding:"7px",borderRadius:8,border:"none",cursor:"pointer",fontSize:12,fontWeight:taxRegime===k?600:400,background:taxRegime===k?"var(--card-bg)":"transparent",color:taxRegime===k?"#8B5CF6":"var(--tab-inactive)",boxShadow:taxRegime===k?"0 1px 4px rgba(0,0,0,0.15)":undefined}}>{l}</button>
          ))}
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:10}}>
          <div><p style={{margin:"0 0 2px",fontSize:9,color:"var(--text-mut)",textTransform:"uppercase"}}>Gross Annual Income</p><p style={{margin:0,fontSize:16,fontWeight:700,color:"var(--text)"}}>{INR(annualIncome)}</p></div>
          <div><p style={{margin:"0 0 2px",fontSize:9,color:"var(--text-mut)",textTransform:"uppercase"}}>Taxable Income</p><p style={{margin:0,fontSize:16,fontWeight:700,color:"var(--text)"}}>{INR(taxableIncome)}</p></div>
        </div>
        {taxRegime==="old"&&<div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:10}}>
          <div><label style={{fontSize:9,fontWeight:700,color:"var(--text-mut)",display:"block",marginBottom:2}}>Section 80C (max ₹1.5L)</label><input type="number" value={ded80C} onChange={e=>setDed80C(Number(e.target.value))} style={{width:"100%",boxSizing:"border-box",padding:"6px 8px",borderRadius:6,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/></div>
          <div><label style={{fontSize:9,fontWeight:700,color:"var(--text-mut)",display:"block",marginBottom:2}}>Section 80D (Health Insurance)</label><input type="number" value={ded80D} onChange={e=>setDed80D(Number(e.target.value))} style={{width:"100%",boxSizing:"border-box",padding:"6px 8px",borderRadius:6,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/></div>
          <div><label style={{fontSize:9,fontWeight:700,color:"var(--text-mut)",display:"block",marginBottom:2}}>Other Deductions</label><input type="number" value={otherDed} onChange={e=>setOtherDed(Number(e.target.value))} style={{width:"100%",boxSizing:"border-box",padding:"6px 8px",borderRadius:6,border:"1.5px solid var(--input-border)",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/></div>
        </div>}
        <div style={{background:"var(--card-bg)",border:"1px solid var(--card-border)",borderRadius:12,padding:"12px"}}>
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}><span style={{fontSize:11,color:"var(--text-sec)"}}>Income Tax</span><span style={{fontSize:14,fontWeight:700,color:"#EF4444"}}>{INR(taxAmt)}</span></div>
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}><span style={{fontSize:11,color:"var(--text-sec)"}}>Health & Education Cess (4%)</span><span style={{fontSize:14,fontWeight:700,color:"#F59E0B"}}>{INR(cess)}</span></div>
          <div style={{borderTop:"1px solid var(--card-border)",margin:"6px 0",paddingTop:6,display:"flex",justifyContent:"space-between"}}><span style={{fontSize:13,fontWeight:700,color:"var(--text)"}}>Total Tax Payable</span><span style={{fontSize:18,fontWeight:800,color:"#DC2626"}}>{INR(totalTax)}</span></div>
          <p style={{margin:"8px 0 0",fontSize:10,color:"var(--text-mut)"}}>Effective rate: {annualIncome>0?((totalTax/annualIncome)*100).toFixed(1):"0"}% of gross income</p>
        </div>
      </Card>
    );
  };

  // ── MODALS ────────────────────────────────────────────────────────────────
  const renderAddModal = () => (
    <div style={{position:"fixed",inset:0,background:"rgba(15,10,40,0.72)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:300,padding:"1rem"}}>
      <div style={{background:"var(--card-bg)",borderRadius:20,boxShadow:"0 24px 60px rgba(0,0,0,0.22)",padding:"1.5rem",width:400,maxWidth:"100%"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"1.1rem"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <div style={{width:36,height:36,borderRadius:10,background:editId!==null?"#FEF3C7":form.type==="income"?"#D1FAE5":"#FEE2E2",display:"flex",alignItems:"center",justifyContent:"center"}}>
              {editId!==null?<Ico n="edit" s={17} c="#D97706"/>:form.type==="income"?<Ico n="up" s={17} c="#10B981"/>:<Ico n="dn" s={17} c="#EF4444"/>}
            </div>
            <p style={{margin:0,fontWeight:700,fontSize:16,color:"var(--text)"}}>{editId!==null?"Edit entry":"New entry"}</p>
          </div>
          <div style={{display:"flex",gap:6}}>
            {editId===null&&<button onClick={()=>{setShowForm(false);setShowBatch(true);setBatchText("");}} style={{width:32,height:32,borderRadius:"50%",background:"var(--card-border)",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:600,color:"var(--text-sec)"}}><Ico n="batch" s={14} c="var(--text-sec)"/></button>}
            <CloseBtn onClick={()=>setShowForm(false)}/>
          </div>
        </div>
        <div style={{display:"flex",gap:8,marginBottom:14,background:"#F3F4F6",borderRadius:10,padding:4}}>
          {[{id:"expense",c:"#EF4444"},{id:"income",c:"#10B981"},{id:"transfer",c:"#3B82F6"}].map(t=>(
            <button key={t.id} onClick={()=>setForm(f=>({...f,type:t.id,category:t.id==="transfer"?"":t.id==="income"?"Salary":"Food",mode:t.id==="transfer"?f.mode||"Bank/UPI":f.mode}))} style={{flex:1,fontSize:13,textTransform:"capitalize",borderRadius:8,padding:"8px",cursor:"pointer",fontWeight:600,border:"none",transition:"all .15s",background:form.type===t.id?(t.id==="income"?"#10B981":t.id==="transfer"?"#3B82F6":"#EF4444"):"transparent",color:form.type===t.id?"#fff":"#9CA3AF"}}>{t.id}</button>
          ))}
        </div>
        {[["Date","date","date"],["Amount (₹)","number","amount"],["Note (optional)","text","note"]].map(([label,type,key])=>(
          <div key={key} style={{marginBottom:10}}>
            <label style={{fontSize:10,fontWeight:700,color:"#6B7280",display:"block",marginBottom:4,textTransform:"uppercase",letterSpacing:"0.06em"}}>{label}</label>
            <input type={type} value={form[key]} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))} placeholder={key==="amount"?"0.00":key==="note"?"e.g. Swiggy, rent…":""} style={{width:"100%",boxSizing:"border-box",borderRadius:10,border:"1.5px solid var(--input-border)",padding:"9px 12px",fontSize:13,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/>
          </div>
        ))}
        <div style={{marginBottom:10}}>
          <label style={{fontSize:10,fontWeight:700,color:"#6B7280",display:"block",marginBottom:4,textTransform:"uppercase",letterSpacing:"0.06em"}}>Tags (comma-separated)</label>
          <input type="text" value={form.tags} onChange={e=>setForm(f=>({...f,tags:e.target.value}))} placeholder="e.g. grocery, urgent" style={{width:"100%",boxSizing:"border-box",borderRadius:10,border:"1.5px solid var(--input-border)",padding:"9px 12px",fontSize:13,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}/>
        </div>
        {form.type !== "transfer" && (
        <div style={{marginBottom:14}}>
          <label style={{fontSize:10,fontWeight:700,color:"#6B7280",display:"block",marginBottom:4,textTransform:"uppercase",letterSpacing:"0.06em"}}>Category</label>
          <select value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))} style={{width:"100%",boxSizing:"border-box",borderRadius:10,border:"1.5px solid var(--input-border)",padding:"9px 12px",fontSize:13,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}>
            {(form.type==="income"?ic:ec).map(c=><option key={c}>{c}</option>)}
          </select>
        </div>
        )}
		{form.type !== "transfer" && (
<div style={{marginBottom:14}}>
  <label style={{fontSize:10,fontWeight:700,color:"#6B7280",display:"block",marginBottom:4,textTransform:"uppercase",letterSpacing:"0.06em"}}>Payment Mode</label>
  <select value={form.mode || "Bank/UPI"} onChange={e=>setForm(f=>({...f,mode:e.target.value}))} style={{width:"100%",boxSizing:"border-box",borderRadius:10,border:"1.5px solid var(--input-border)",padding:"9px 12px",fontSize:13,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}>
    {MODES.map(m=><option key={m}>{m}</option>)}
  </select>
</div>
)}
{form.type === "transfer" && (
<div style={{marginBottom:14}}>
  <label style={{fontSize:10,fontWeight:700,color:"#6B7280",display:"block",marginBottom:4,textTransform:"uppercase",letterSpacing:"0.06em"}}>From → To</label>
  <div style={{display:"flex",gap:8,alignItems:"center"}}>
    <select value={form.fromMode} onChange={e=>setForm(f=>({...f,fromMode:e.target.value}))} style={{flex:1,borderRadius:10,border:"1.5px solid var(--input-border)",padding:"9px 12px",fontSize:13,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}>
      {MODES.map(m=><option key={m}>{m}</option>)}
    </select>
    <span style={{fontSize:16,color:"#6B7280"}}>→</span>
    <select value={form.toMode} onChange={e=>setForm(f=>({...f,toMode:e.target.value}))} style={{flex:1,borderRadius:10,border:"1.5px solid var(--input-border)",padding:"9px 12px",fontSize:13,outline:"none",color:"var(--text)",background:"var(--input-bg)"}}>
      {MODES.filter(m=>m!==form.fromMode).map(m=><option key={m}>{m}</option>)}
    </select>
  </div>
</div>
)}
		
        <div style={{display:"flex",gap:8}}>
          <button onClick={()=>setShowForm(false)} style={{flex:1,fontSize:13,cursor:"pointer",borderRadius:10,padding:"10px",border:"1.5px solid var(--card-border)",background:"var(--card-bg)",color:"var(--text)",fontWeight:600}}>Cancel</button>
          <button onClick={saveForm} style={{flex:2,fontSize:14,cursor:"pointer",background:form.type==="income"?"#10B981":"linear-gradient(135deg,#8B5CF6,#7C3AED)",color:"#fff",border:"none",borderRadius:10,padding:"10px",fontWeight:700}}>
            {editId!==null?"Save changes":"Add entry"}
          </button>
        </div>
      </div>
    </div>
  );

  const renderBatchModal = () => (
    <div style={{position:"fixed",inset:0,background:"rgba(15,10,40,0.72)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:300,padding:"1rem"}}>
      <div style={{background:"var(--card-bg)",borderRadius:20,boxShadow:"0 24px 60px rgba(0,0,0,0.22)",padding:"1.5rem",width:400,maxWidth:"100%"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"1.1rem"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <div style={{width:36,height:36,borderRadius:10,background:"#EDE9FE",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="batch" s={17} c="#8B5CF6"/></div>
            <p style={{margin:0,fontWeight:700,fontSize:16,color:"var(--text)"}}>Batch add entries</p>
          </div>
          <CloseBtn onClick={()=>setShowBatch(false)}/>
        </div>
        <p style={{fontSize:11,color:"var(--text-sec)",margin:"0 0 8px",lineHeight:1.5}}>One per line: <code style={{background:"var(--card-border)",padding:"1px 5px",borderRadius:4,fontSize:10}}>Amount,Category,Note,Mode(Cash/Bank/UPI)</code></p>
        <textarea value={batchText} onChange={e=>setBatchText(e.target.value)} placeholder={"50,Uber,Office ride,Cash\n200,Zomato,Dinner,Bank/UPI\n5000,Salary,June salary,Bank/UPI"} rows={8} style={{width:"100%",boxSizing:"border-box",borderRadius:10,border:"1.5px solid var(--input-border)",padding:"9px 12px",fontSize:12,outline:"none",color:"var(--text)",background:"var(--input-bg)",resize:"vertical",fontFamily:"monospace"}}/>
        <div style={{display:"flex",gap:8,marginTop:12}}>
          <button onClick={()=>setShowBatch(false)} style={{flex:1,fontSize:13,cursor:"pointer",borderRadius:10,padding:"10px",border:"1.5px solid var(--card-border)",background:"var(--card-bg)",color:"var(--text)",fontWeight:600}}>Cancel</button>
          <button onClick={()=>{
            const lines = batchText.split("\n").map(l=>l.trim()).filter(Boolean);
            let added=0;
            const newEntries = [];
            let maxNId = state.nextId;
            for(const line of lines){
              const parts = line.split(",").map(p=>p.trim());
              if(parts.length<2) continue;
              const amt = parseFloat(parts[0]);
              if(isNaN(amt)||amt<=0) continue;
              const cat = parts[1];
              const note = parts[2]||"";
              const mode = parts[3]||"Bank/UPI";
              const validModes = MODES.map(m=>m.toLowerCase());
              const matchedMode = validModes.includes(mode.toLowerCase()) ? (mode.toLowerCase()==="cash"?"Cash":"Bank/UPI") : "Bank/UPI";
              const isInc = [...ic,...ec].includes(cat) ? (ic.includes(cat)?"income":"expense") : "expense";
              newEntries.push({date:new Date().toISOString().slice(0,10),type:isInc,amount:amt,category:cat,note:note,mode:matchedMode,tags:[],id:maxNId++});
              added++;
            }
            if(added===0){showToast("No valid entries found");return;}
            upd(s=>({entries:[...s.entries,...newEntries],nextId:maxNId}));
            setShowBatch(false);
            showToast(`${added} entries added`);
          }} style={{flex:2,fontSize:14,cursor:"pointer",background:"linear-gradient(135deg,#8B5CF6,#7C3AED)",color:"#fff",border:"none",borderRadius:10,padding:"10px",fontWeight:700}}>Add {batchText.split("\n").filter(l=>l.trim()).length} entries</button>
        </div>
      </div>
    </div>
  );

  const renderHistModal = () => (
    <div style={{position:"fixed",inset:0,background:"rgba(15,10,40,0.72)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:300,padding:"1rem"}}>
      <div style={{background:"var(--card-bg)",borderRadius:20,boxShadow:"0 24px 60px rgba(0,0,0,0.22)",padding:"1.5rem",width:480,maxWidth:"100%",maxHeight:"82vh",overflowY:"auto"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"1.1rem"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <div style={{width:36,height:36,borderRadius:10,background:"var(--card-border)",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="cal" s={18} c="#8B5CF6"/></div>
            <p style={{margin:0,fontWeight:700,fontSize:16,color:"var(--text)"}}>Past months</p>
          </div>
          <CloseBtn onClick={()=>setShowHist(false)}/>
        </div>
        {pastMonths.length===0?(
          <div style={{textAlign:"center",padding:"2.5rem 1rem"}}>
            <div style={{width:64,height:64,borderRadius:"50%",background:"var(--card-border)",margin:"0 auto 1rem",display:"flex",alignItems:"center",justifyContent:"center"}}>
              <Ico n="cal" s={28} c="var(--text-mut)"/>
            </div>
            <p style={{margin:"0 0 6px",fontWeight:600,fontSize:15,color:"var(--text)"}}>No past data found</p>
            <p style={{margin:"0 0 1.5rem",fontSize:13,color:"var(--text-sec)",lineHeight:1.6}}>Add entries to start building your financial history.</p>
            <button onClick={()=>setShowHist(false)} style={{background:"#8B5CF6",color:"#fff",border:"none",borderRadius:10,padding:"10px 28px",fontSize:14,fontWeight:600,cursor:"pointer"}}>Got it</button>
          </div>
        ):(
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            {pastMonths.map(pm=>(
              <div key={pm.key} style={{display:"flex",alignItems:"center",gap:10,padding:"12px 14px",background:"var(--card-bg)",borderRadius:12,border:"1px solid var(--card-border)"}}>
                <div style={{width:40,height:40,borderRadius:10,background:"var(--card-border)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                  <span style={{fontSize:10,fontWeight:800,color:"#8B5CF6"}}>{MN[pm.m]}</span>
                </div>
                <div style={{flex:1}}>
                  <p style={{margin:"0 0 3px",fontSize:13,fontWeight:700,color:"var(--text)"}}>{FM[pm.m]} {pm.y}</p>
                  <p style={{margin:0,fontSize:11}}>
                    <span style={{color:"#10B981"}}>+{INR(pm.inc)}</span>
                    <span style={{margin:"0 5px",color:"#D1D5DB"}}>·</span>
                    <span style={{color:"#EF4444"}}>-{INR(pm.exp)}</span>
                    <span style={{margin:"0 5px",color:"#D1D5DB"}}>·</span>
                    <span style={{color:pm.net>=0?"#8B5CF6":"#EF4444",fontWeight:700}}>{pm.net>=0?"+":""}{INR(pm.net)}</span>
                  </p>
                </div>
                <button onClick={()=>{setViewM({y:pm.y,m:pm.m});setTab("tracker");setView("monthly");setShowHist(false);}} style={{fontSize:11,padding:"5px 10px",cursor:"pointer",borderRadius:8,border:"1px solid var(--card-border)",background:"var(--card-bg)",color:"var(--text)",fontWeight:600}}>View</button>
                <button onClick={async ()=>{const rows=[["Date","Type","Amount","Category","Note","Mode"],...pm.entries.map(e=>[e.date,e.type,e.amount,e.category,`"${e.note||""}"`,`"${e.mode||"Bank/UPI"}"`])]; await dl(rows.map(r=>r.join(",")).join("\n"),`FinTrack_${pm.key}.csv`,"text/csv;charset=utf-8");}} style={{fontSize:11,padding:"5px 8px",cursor:"pointer",borderRadius:8,border:"1px solid var(--card-border)",background:"var(--card-bg)",color:"var(--text-sec)",display:"flex",alignItems:"center",gap:4}}> <Ico n="dl" s={12} c="#6B7280"/> CSV </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const renderDataModal = () => (
    <div style={{position:"fixed",inset:0,background:"rgba(15,10,40,0.72)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:300,padding:"1rem"}}>
      <div style={{background:"var(--card-bg)",borderRadius:20,boxShadow:"0 24px 60px rgba(0,0,0,0.22)",padding:"1.5rem",width:420,maxWidth:"100%"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"1.1rem"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <div style={{width:36,height:36,borderRadius:10,background:"#DBEAFE",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="dl" s={18} c="#3B82F6"/></div>
            <p style={{margin:0,fontWeight:700,fontSize:16,color:"var(--text)"}}>Data management</p>
          </div>
          <CloseBtn onClick={()=>setShowData(false)}/>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          {[
            {ico:"dl",label:"Export all entries as CSV",sub:"Download spreadsheet",c:"#3B82F6",bg:"#EFF6FF",fn:exportCSV},
            {ico:"dl",label:"Export full backup (JSON)",sub:"Save all app data",c:"#8B5CF6",bg:"#EDE9FE",fn:exportJSON},
            {ico:"ul",label:"Import backup (JSON)",sub:"Select a FinTrack_Backup_*.json file from your device",c:"#10B981",bg:"#F0FDF4",fn:()=>fileRef.current?.click()},
            {ico:"reset",label:"Reset all data",sub:"Permanently delete everything",c:"#EF4444",bg:"#FEF2F2",fn:resetAll},
            {ico:"ul",label:"Copy periodic report to clipboard",sub:"Plain-text summary of this month",c:"#F97316",bg:"#FFF7ED",fn:()=>{
              const incTotal = entries.filter(e=>e.type==="income"&&e.date.slice(0,7)===curMk).reduce((a,b)=>a+b.amount,0);
              const expTotal = entries.filter(e=>e.type==="expense"&&e.date.slice(0,7)===curMk).reduce((a,b)=>a+b.amount,0);
              const topCat = [...catData].sort((a,b)=>b.value-a.value).slice(0,3).map(c=>`${c.name}: ${INR(c.value)}`).join(", ");
              const lines = [
                `📊 FinTrack Report — ${FM[viewM.m]} ${viewM.y}`,
                `──────────────────────────────`,
                `Income:      ${INR(incTotal)}`,
                `Expenses:    ${INR(expTotal)}`,
                `Savings:     ${INR(incTotal-expTotal)}`,
                `Top spends:  ${topCat||"None"}`,
                `Net Worth:   ${sINR(netWorthTotal)}`,
                `Health:      ${healthLevel.l} (${Math.round(healthScore)}/100)`,
                `──────────────────────────────`,
                `Generated by FinTrack`,
              ].join("\n");
              navigator.clipboard?.writeText(lines).then(()=>showToast("📋 Report copied to clipboard")).catch(()=>showToast("Copy failed — select text manually"));
            }},
          ].map(({ico,label,sub,c,bg,fn})=>(
            <button key={label} onClick={fn} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 14px",borderRadius:12,background:bg,border:"none",cursor:"pointer",textAlign:"left",width:"100%"}}>
              <div style={{width:36,height:36,borderRadius:9,background:"rgba(255,255,255,0.7)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Ico n={ico} s={17} c={c}/></div>
              <div><p style={{margin:"0 0 1px",fontSize:13,fontWeight:600,color:"var(--text)"}}>{label}</p><p style={{margin:0,fontSize:11,color:"var(--text-sec)"}}>{sub}</p></div>
            </button>
          ))}
        </div>
        {/* Changed accept criteria to help Android systems pick up custom extension maps easily */}
<input ref={fileRef} type="file" accept=".json,application/json,*/*" style={{display:"none"}} onChange={e=>{if(e.target.files[0])importJSON(e.target.files[0]);}}/>
      </div>
    </div>
  );

  // ── MAIN RENDER ───────────────────────────────────────────────────────────
  return (
    <div style={{fontFamily:"system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",maxWidth:720,margin:"0 auto",minHeight:"100vh",background:"var(--bg)",position:"relative"}}>

      {/* 🔐 PIN Lock overlay */}
      {locked && (
        <div style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:"var(--bg)",zIndex:99999,display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
          <div style={{background:"var(--card-bg)",borderRadius:20,boxShadow:"0 24px 60px rgba(0,0,0,0.22)",padding:"2rem",width:320,maxWidth:"100%",textAlign:"center",position:"relative"}}>
            {!savedPin && <button onClick={()=>{setLocked(false);setPinMode("unlock");setPinInput("");setPinConfirm("");setPinErr("");}} aria-label="Close" style={{position:"absolute",top:12,right:12,width:30,height:30,borderRadius:"50%",background:"var(--card-border)",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n="x" s={14} c="var(--text-sec)"/></button>}
            <div style={{width:56,height:56,borderRadius:"50%",background:"#EDE9FE",margin:"0 auto 16px",display:"flex",alignItems:"center",justifyContent:"center"}}>
              <Ico n="lock" s={26} c="#8B5CF6"/>
            </div>
            <p style={{margin:"0 0 4px",fontSize:18,fontWeight:700,color:"var(--text)"}}>FinTrack</p>
            <p style={{margin:"0 0 16px",fontSize:13,color:"var(--text-sec)"}}>{pinMode==="set"?"Set your 4-digit PIN":"Enter your PIN"}</p>
            <input type="password" inputMode="numeric" maxLength={4} value={pinInput} onChange={e=>{const v=e.target.value.replace(/\D/g,"").slice(0,4);setPinInput(v);setPinErr("");}} placeholder="• • • •" style={{width:"100%",boxSizing:"border-box",textAlign:"center",fontSize:28,letterSpacing:8,padding:"10px",borderRadius:10,border:"1.5px solid var(--input-border)",outline:"none",background:"var(--input-bg)",color:"var(--text)",marginBottom:10}}/>
            {pinErr&&<p style={{margin:"0 0 8px",fontSize:12,color:"#EF4444"}}>{pinErr}</p>}
            {pinMode==="set" && (
              <>
                <input type="password" inputMode="numeric" maxLength={4} value={pinConfirm} onChange={e=>{const v=e.target.value.replace(/\D/g,"").slice(0,4);setPinConfirm(v);setPinErr("");}} placeholder="Confirm • • • •" style={{width:"100%",boxSizing:"border-box",textAlign:"center",fontSize:28,letterSpacing:8,padding:"10px",borderRadius:10,border:"1.5px solid var(--input-border)",outline:"none",background:"var(--input-bg)",color:"var(--text)",marginBottom:10}}/>
                <button onClick={()=>{
                  if(pinInput.length<4||pinInput!==pinConfirm){setPinErr("PINs must match and be 4 digits");return;}
                  setPin(pinInput);setLocked(false);setPinMode("unlock");setPinInput("");setPinConfirm("");showToast("PIN set successfully");
                }} style={{width:"100%",padding:"12px",borderRadius:10,border:"none",background:"#8B5CF6",color:"#fff",fontSize:14,fontWeight:700,cursor:"pointer",marginBottom:6}}>Set PIN</button>
              </>
            )}
            {pinMode==="unlock" && (
              <>
                <button onClick={()=>{
                  if(pinInput.length<4){setPinErr("Enter 4-digit PIN");return;}
                  if(!checkPin(pinInput)){setPinErr("Wrong PIN");return;}
                  setLocked(false);setPinInput("");
                }} style={{width:"100%",padding:"12px",borderRadius:10,border:"none",background:"#8B5CF6",color:"#fff",fontSize:14,fontWeight:700,cursor:"pointer",marginBottom:6}}>Unlock</button>
                <button onClick={()=>{
                  setConf({msg:"Forgot PIN? This will RESET ALL YOUR DATA and remove the PIN. This cannot be undone.",onConfirm:resetAllWithPin});
                }} style={{background:"none",border:"none",color:"var(--text-mut)",fontSize:11,cursor:"pointer",textDecoration:"underline"}}>Forgot PIN? Reset data</button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Gradient header */}
      <div style={{background:"var(--header-bg)",padding:"1.25rem 1.25rem 0.75rem",position:"sticky",top:0,zIndex:10}}>
        <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:"0.9rem"}}>
          <div>
		  <p style={{margin:"0 0 2px",fontSize:16,color:"rgba(255,255,255,0.9)",letterSpacing:"0.2em",textTransform:"uppercase"}}>Personal Finance Tracker</p>
            <p style={{margin:"0 0 2px",fontSize:12,color:"rgba(255,255,255,0.6)",letterSpacing:"0.1em",textTransform:"uppercase"}}>Total balance</p>
            <p style={{margin:0,fontSize:30,fontWeight:700,color:runBal>=0?"#6EE7B7":"#FCA5A5",letterSpacing:"-0.5px"}}>{sINR(runBal)}</p>
          </div>
          <div style={{display:"flex",gap:7,flexWrap:"wrap",justifyContent:"flex-end"}}>
            <button onClick={openAdd} style={{display:"flex",alignItems:"center",gap:5,fontSize:12,padding:"7px 14px",borderRadius:8,background:"rgba(255,255,255,0.2)",color:"#fff",border:"1px solid rgba(255,255,255,0.3)",cursor:"pointer",fontWeight:600}}><Ico n="plus" s={13} c="#fff"/> Add</button>
            <button onClick={()=>setShowHist(true)} style={{display:"flex",alignItems:"center",gap:5,fontSize:12,padding:"7px 14px",borderRadius:8,background:"rgba(255,255,255,0.12)",color:"#fff",border:"1px solid rgba(255,255,255,0.2)",cursor:"pointer",fontWeight:600}}><Ico n="cal" s={13} c="#fff"/> History</button>
            <button onClick={()=>setShowData(true)} style={{display:"flex",alignItems:"center",gap:5,fontSize:12,padding:"7px 14px",borderRadius:8,background:"rgba(255,255,255,0.12)",color:"#fff",border:"1px solid rgba(255,255,255,0.2)",cursor:"pointer",fontWeight:600}}><Ico n="dl" s={13} c="#fff"/> Data</button>
            <button onClick={()=>{if(undoStack.length===0)return;setConf({msg:"Undo the last action? This will revert to the previous state.",onConfirm:()=>{const[prev,...rest]=undoStack;setState(prev);saveData(prev);setUndoStack(rest);setConf(null);showToast("Undone");}});}} style={{display:"flex",alignItems:"center",gap:5,fontSize:12,padding:"7px 14px",borderRadius:8,background:"rgba(255,255,255,0.12)",color:undoStack.length>0?"#fff":"rgba(255,255,255,0.3)",border:`1px solid ${undoStack.length>0?"rgba(255,255,255,0.3)":"rgba(255,255,255,0.1)"}`,cursor:undoStack.length>0?"pointer":"default",fontWeight:600}}><Ico n="reset" s={13} c={undoStack.length>0?"#fff":"rgba(255,255,255,0.3)"}/> Undo</button>
            <button onClick={()=>setHideAmt(d=>!d)} style={{display:"flex",alignItems:"center",gap:5,fontSize:12,padding:"7px 14px",borderRadius:8,background:"rgba(255,255,255,0.12)",color:"#fff",border:"1px solid rgba(255,255,255,0.2)",cursor:"pointer",fontWeight:600}}>{hideAmt?<Ico n="eyeoff" s={14} c="#fff"/>:<Ico n="eye" s={14} c="#fff"/>}</button>
            <button onClick={()=>setDark(d=>!d)} style={{display:"flex",alignItems:"center",gap:5,fontSize:12,padding:"7px 14px",borderRadius:8,background:"rgba(255,255,255,0.12)",color:"#fff",border:"1px solid rgba(255,255,255,0.2)",cursor:"pointer",fontWeight:600}}>{dark?"☀️":"🌙"}</button>
            {!savedPin && <button onClick={()=>{setPinMode("set");setPinInput("");setPinConfirm("");setPinErr("");setLocked(true);}} style={{display:"flex",alignItems:"center",gap:5,fontSize:12,padding:"7px 14px",borderRadius:8,background:"rgba(255,255,255,0.12)",color:"#fff",border:"1px solid rgba(255,255,255,0.2)",cursor:"pointer",fontWeight:600}}><Ico n="lock" s={14} c="#fff"/> Set PIN</button>}
            {savedPin && <button onClick={()=>{setPinMode("unlock");setLocked(true);setPinInput("");setPinErr("");}} style={{display:"flex",alignItems:"center",gap:5,fontSize:12,padding:"7px 14px",borderRadius:8,background:"rgba(255,255,255,0.12)",color:"#fff",border:"1px solid rgba(255,255,255,0.2)",cursor:"pointer",fontWeight:600}}><Ico n="lock" s={14} c="#fff"/> Lock</button>}
          </div>
        </div>

        {/* Tab nav — scrollable, compact for mobile */}
        <div style={{display:"flex",gap:3,overflowX:"auto",paddingBottom:2,scrollbarWidth:"none",WebkitOverflowScrolling:"touch"}}>
          {TABS.map(t=>(
            <button key={t.id} onClick={()=>setTab(t.id)} style={{display:"flex",alignItems:"center",gap:4,padding:"6px 10px",borderRadius:"8px 8px 0 0",border:"none",cursor:"pointer",fontWeight:600,fontSize:11,whiteSpace:"nowrap",flexShrink:0,transition:"all .15s",background:tab===t.id?"var(--bg)":"transparent",color:tab===t.id?t.ac:"rgba(255,255,255,0.55)"}}>
              {tab===t.id&&<Ico n={t.ico} s={11} c={t.ac}/>}{t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div style={{padding:"1.1rem",paddingBottom:"3rem"}}>
        {tab==="dashboard" && renderDashboard()}
        {tab==="tracker"   && renderTracker()}
        {tab==="analytics" && renderAnalytics()}
        {tab==="budget"    && renderBudget()}
        {tab==="goals"     && renderGoals()}
        {tab==="loans"     && renderLoans()}
        {tab==="networth"  && renderNetWorth()}
        {tab==="invest"    && renderInvest()}
        {tab==="taxcalc"   && renderTaxCalc()}
        {tab==="settings"  && renderSettings()}
      </div>

      {/* Modals */}
      {showForm && renderAddModal()}
      {showBatch && renderBatchModal()}
      {showHist && renderHistModal()}
      {showData && renderDataModal()}
	  {/* Custom Confirmation Popup */}
      {conf && (
        <div style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:"rgba(0,0,0,0.4)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100000,padding:20}}>
          <div style={{background:"var(--card-bg)",borderRadius:16,padding:20,width:"100%",maxWidth:320,boxShadow:"0 10px 25px rgba(0,0,0,0.1)",textAlign:"center"}}>
            <h4 style={{margin:"0 0 10px 0",color:"var(--text)",fontSize:16,fontWeight:600}}>{conf.title||"Confirm"}</h4>
            <p style={{margin:"0 0 20px 0",color:"var(--text-sec)",fontSize:14,lineHeight:"20px"}}>{conf.msg}</p>
            <div style={{display:"flex",gap:12}}>
              <button onClick={() => setConf(null)} style={{flex:1,padding:"10px",borderRadius:10,border:"1px solid var(--card-border)",background:"var(--card-bg)",color:"var(--text)",fontWeight:500,cursor:"pointer",fontSize:14}}>Cancel</button>
              <button onClick={conf.onConfirm} style={{flex:1,padding:"10px",borderRadius:10,border:"none",background:"#EF4444",color:"#fff",fontWeight:500,cursor:"pointer",fontSize:14}}>Confirm</button>
            </div>
          </div>
        </div>
      )}

      {/* Toast notification */}
      {toast && (
        <div style={{position:"fixed",bottom:80,left:16,right:16,zIndex:99999,display:"flex",justifyContent:"center",pointerEvents:"none"}}>
          <div style={{background:dark?"#1e293b":"#1e1b4b",color:"#fff",padding:"12px 20px",borderRadius:12,fontSize:13,fontWeight:500,boxShadow:"0 8px 30px rgba(0,0,0,0.2)",textAlign:"center",maxWidth:"90%",border:"1px solid rgba(255,255,255,0.1)"}}>
            {toast}
          </div>
        </div>
      )}

      {/* Footer */}
      <div style={{textAlign:"center",padding:"1rem 0 1.5rem",borderTop:"1px solid var(--card-border)",marginTop:"1rem"}}>
        <p style={{margin:0,fontSize:11,color:"var(--text-mut)",letterSpacing:"0.06em"}}>Created by <span style={{ fontWeight: 600, color: "#A5B4FC", "textDecoration": "none" }}>
  <a href="https://pratik-acharya.netlify.app/" target="_blank" style={{ color: "inherit", textDecoration: "inherit" }}>PA</a>
</span>
</p>
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<App/>);
