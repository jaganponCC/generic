import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import hero1 from '../assets/hero1.jpg';
import hero2 from '../assets/hero2.jpg';
import relumeIcon from '../assets/Relume.svg';
import straightenIcon from '../assets/straighten.svg';
import surgicalIcon from '../assets/surgical.svg';
import dentistryIcon from '../assets/dentistry.svg';
import com1 from '../assets/company-1.jpg';
import com2 from '../assets/company-2.jpg';
import diff1 from '../assets/diff1.jpg';
import diff2 from '../assets/diff2.jpg';
import diff3 from '../assets/diff3.jpg';
import partner from '../assets/partner.jpg';
import his1 from '../assets/his1.jpg';
import his2 from '../assets/his2.jpg';
import his3 from '../assets/his3.jpg';
import his4 from '../assets/his4.jpg';
import his5 from "../assets/his5'.jpg";
import logoImg from '../assets/logo.png';
import testimonialImg from '../assets/testimonal.jpg';

import { FONT_SANS_STACK, FONT_MONO_STACK } from '../theme/fonts';

/* ΓöÇΓöÇΓöÇ Design Tokens ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */
const P = '#1d4ed8';      // blue
const PD = '#1e40af';     // dark blue
const W = '#ffffff';
const BG = '#f9fafb';
const PBG = '#f3f4f6';    // panel background (right col)
const T = '#111827';      // text dark
const TM = '#374151';     // text mid
const TG = '#6b7280';     // text grey/muted
const BD = '#e5e7eb';     // border
const CONTACT_MAP_MUTED = 'rgba(0, 8, 6, 0.6)';
const DEFAULT_GOOGLE_MAPS_EMBED =
  'https://maps.google.com/maps?q=Kincha%20Dental%20Centre,%20Jayanagar,%20Bangalore&t=&z=15&ie=UTF8&iwloc=&output=embed';
const HF = '#0528fc';     // Figma hero primary (CortexCraft template 2479:4390)
const HF_D = '#0419d4';   // pressed / hover

const HERO_FIGMA_GRADIENT = `url("data:image/svg+xml,${encodeURIComponent('<svg viewBox="0 0 1440 823.94" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none"><rect width="100%" height="100%" fill="url(#heroGrad)" opacity="1"/><defs><radialGradient id="heroGrad" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="10" gradientTransform="matrix(132.72 0 0 132.72 1152 164.79)"><stop stop-color="rgb(232,244,255)" offset="0"/><stop stop-color="rgba(232,244,255,0)" offset="0.5"/></radialGradient></defs></svg>')}")`;

const STATS_SECTION_GRADIENT = `url("data:image/svg+xml,${encodeURIComponent('<svg viewBox="0 0 1440 228" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none"><rect width="100%" height="100%" fill="url(#statsGrad)" opacity="1"/><defs><radialGradient id="statsGrad" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="10" gradientTransform="matrix(72.897 0 0 72.897 720 114)"><stop stop-color="rgb(255,255,255)" offset="0"/><stop stop-color="rgba(255,255,255,0)" offset="0.7"/></radialGradient></defs></svg>')}")`;

/* ΓöÇΓöÇΓöÇ Static Data ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */
const SERVICES = [
  { title: 'Implants', desc: 'Advanced 3D imaging and surgical precision' },
  { title: 'Orthodontics', desc: 'Comprehensive alignment solutions for all ages' },
  { title: 'Pediatric care', desc: 'Gentle dentistry designed for young patients' },
  { title: 'General dentistry', desc: 'Preventive and restorative treatments' },
];

const ABOUT = [
  { title: 'Our story', desc: 'Four decades of trusted dental care' },
  { title: 'Why KDC', desc: 'What sets us apart in modern dentistry' },
  { title: 'The team', desc: 'Meet our experienced practitioners' },
  { title: 'Contact', desc: 'Reach us in Jayanagar' },
];

const POSTS = [
  { title: 'First visit comfort', desc: 'How we ease children into dental care', img: hero1 },
  { title: 'Digital transformation', desc: 'Why we moved beyond traditional platforms', img: hero2 },
];

/* ΓöÇΓöÇΓöÇ SVG: Isometric cube icon (matches screenshot bullet) ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */
function CubeIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none"
      style={{ flexShrink: 0, marginTop: 2 }}>
      <rect width="24" height="24" rx="5" fill={T} />
      {/* isometric cube faces */}
      <polygon points="12,5 19,9 19,15 12,19 5,15 5,9" fill="none" stroke={W} strokeWidth="1.1" />
      <line x1="12" y1="5" x2="12" y2="19" stroke={W} strokeWidth="1.1" />
      <line x1="5" y1="9" x2="19" y2="9" stroke={W} strokeWidth="1.1" />
      <line x1="5" y1="15" x2="19" y2="15" stroke={W} strokeWidth="1.1" />
    </svg>
  );
}

/* ΓöÇΓöÇΓöÇ SVG: chevron down ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */
function ChevronDown({ size = 14, color = TM }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none"
      style={{ display: 'inline-block', verticalAlign: 'middle', marginLeft: 2 }}>
      <path d="M3 5l4 4 4-4" stroke={color} strokeWidth="1.6"
        strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ΓöÇΓöÇΓöÇ SVG: chevron right ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */
function ChevronRight() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none"
      style={{ display: 'inline-block', verticalAlign: 'middle', marginLeft: 4 }}>
      <path d="M5 3l4 4-4 4" stroke={T} strokeWidth="1.6"
        strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ΓöÇΓöÇΓöÇ Navbar ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */
function Navbar({ onLoginClick }) {
  const [scrolled, setScrolled] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);

  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 4);
    window.addEventListener('scroll', h, { passive: true });
    return () => window.removeEventListener('scroll', h);
  }, []);

  return (
    <header style={{
      position: 'sticky', top: 0, zIndex: 200,
      background: W,
      borderBottom: `1px solid ${BD}`,
      boxShadow: scrolled && !megaOpen ? '0 1px 6px rgba(0,0,0,0.07)' : 'none',
      transition: 'box-shadow 0.2s',
      fontFamily: FONT_MONO_STACK,
    }}>
      <div style={{
        maxWidth: 1400, margin: '0 auto',
        padding: '0 32px',
        display: 'flex', alignItems: 'center',
        height: 60,
      }}>
        {/* ΓöÇΓöÇ Logo ΓöÇΓöÇ */}
        <a href="#" style={{
          display: 'flex', alignItems: 'center',
          textDecoration: 'none', marginRight: 40, flexShrink: 0,
        }}>
          <img src={logoImg} alt="Kincha Dental Care" style={{ height: 40, width: 'auto' }} />
        </a>

        {/* ΓöÇΓöÇ Nav links ΓöÇΓöÇ */}
        <nav style={{ display: 'flex', alignItems: 'center', gap: 2, flex: 1 }}>
          {['Our legacy', 'Treatments', 'Pediatric wing'].map(label => (
            <NavBtn key={label} label={label} />
          ))}
          <NavBtn label="More" chevron onClick={() => setMegaOpen(!megaOpen)} />
        </nav>

        {/* ΓöÇΓöÇ CTA buttons ΓöÇΓöÇ */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            onClick={onLoginClick}
            style={signInStyle}
            onMouseEnter={e => { e.currentTarget.style.borderColor = P; e.currentTarget.style.color = P; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = BD; e.currentTarget.style.color = TM; }}
          >Sign in</button>

          <button
            onClick={onLoginClick}
            style={bookStyle}
            onMouseEnter={e => e.currentTarget.style.background = PD}
            onMouseLeave={e => e.currentTarget.style.background = P}
          >Book</button>
        </div>
      </div>

      {/* ΓöÇΓöÇ Dropdown Mega Menu ΓöÇΓöÇ */}
      <div style={{
        position: 'absolute',
        top: '100%',
        left: 0,
        right: 0,
        background: W,
        boxShadow: megaOpen ? '0 10px 25px rgba(0,0,0,0.08)' : 'none',
        borderBottom: megaOpen ? `1px solid ${BD}` : 'none',
        overflow: 'hidden',
        maxHeight: megaOpen ? 600 : 0,
        opacity: megaOpen ? 1 : 0,
        transition: 'max-height 0.35s ease-in-out, opacity 0.25s ease-in-out',
      }}>
        <MegaSection />
      </div>
    </header>
  );
}

const signInStyle = {
  padding: '7px 20px',
  border: `1px solid ${BD}`,
  borderRadius: 8, background: 'transparent',
  fontSize: 14, fontWeight: 500, color: TM,
  cursor: 'pointer', transition: 'border-color 0.15s, color 0.15s',
  whiteSpace: 'nowrap',
};

const bookStyle = {
  padding: '7px 22px',
  border: 'none', borderRadius: 8,
  background: P, color: W,
  fontSize: 14, fontWeight: 600,
  cursor: 'pointer', transition: 'background 0.15s',
  whiteSpace: 'nowrap',
};

function NavBtn({ label, chevron, onClick }) {
  const [hov, setHov] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background: hov ? '#eff6ff' : 'transparent',
        border: 'none', borderRadius: 7,
        padding: '8px 16px',
        fontSize: 14, fontWeight: 500,
        color: hov ? P : TM,
        cursor: 'pointer', transition: 'all 0.15s',
        whiteSpace: 'nowrap',
        display: 'flex', alignItems: 'center',
      }}
    >
      {label}
      {chevron && <ChevronDown />}
    </button>
  );
}

/* ΓöÇΓöÇΓöÇ First Section: Mega Panel (matches Figma exactly) ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */
function MegaSection() {
  return (
    <div style={{
      maxWidth: 1200,
      margin: '0 auto',
      display: 'flex',
    }}>
      {/* ΓöÇΓöÇ Column 1: Clinical services ΓöÇΓöÇ */}
      <div style={{
        flex: '0 0 37%',
        padding: '28px 24px 32px 32px',
        borderRight: `1px solid ${BD}`,
      }}>
        <p style={colHeaderStyle}>Clinical services</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {SERVICES.map(s => <MenuItem key={s.title} title={s.title} desc={s.desc} />)}
        </div>
      </div>

      {/* ΓöÇΓöÇ Column 2: About us ΓöÇΓöÇ */}
      <div style={{
        flex: '0 0 30%',
        padding: '28px 24px 32px 24px',
        borderRight: `1px solid ${BD}`,
      }}>
        <p style={colHeaderStyle}>About us</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {ABOUT.map(a => <MenuItem key={a.title} title={a.title} desc={a.desc} active={a.active} />)}
        </div>
      </div>

      {/* ΓöÇΓöÇ Column 3: From the clinic ΓöÇΓöÇ */}
      <div style={{
        flex: 1,
        background: PBG,
        padding: '28px 32px 32px 32px',
        borderBottomRightRadius: 12,
        borderBottomLeftRadius: 0,
      }}>
        <p style={{
          fontSize: 15, fontWeight: 500, color: T,
          marginBottom: 20, letterSpacing: '0.01em',
          fontFamily: FONT_MONO_STACK,
        }}>From the clinic</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          {POSTS.map(p => <ClinicCard key={p.title} title={p.title} desc={p.desc} img={p.img} />)}
        </div>
        <ViewMore />
      </div>
    </div>
  );
}

const colHeaderStyle = {
  fontSize: 12, fontWeight: 700, color: TG,
  marginBottom: 16, letterSpacing: '0.01em',
  fontFamily: FONT_MONO_STACK,
};

function MenuItem({ title, desc, active }) {
  const [hov, setHov] = useState(false);
  const isActiveOrHov = active || hov;
  return (
    <div
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{ display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer' }}
    >
      <img src={relumeIcon} alt="icon" style={{ width: 22, height: 22, flexShrink: 0, marginTop: 1 }} />
      <div>
        <p style={{
          fontSize: 14, fontWeight: 700,
          color: isActiveOrHov ? P : T,
          marginBottom: 2, lineHeight: 1.3,
          transition: 'color 0.15s',
          fontFamily: FONT_MONO_STACK,
        }}>{title}</p>
        <p style={{ fontSize: 12.5, color: TG, lineHeight: 1.45, fontFamily: FONT_SANS_STACK }}>{desc}</p>
      </div>
    </div>
  );
}

function ClinicCard({ title, desc, img }) {
  const [hov, setHov] = useState(false);
  return (
    <div
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 16,
        cursor: 'pointer',
      }}
    >
      {/* Image container */}
      <div style={{
        width: 140, height: 90, borderRadius: 16,
        background: '#d1d5db',
        flexShrink: 0, overflow: 'hidden',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: hov ? '0 6px 18px rgba(0,0,0,0.1)' : 'none',
        transition: 'box-shadow 0.2s',
      }}>
        {img ? (
          <img src={img} alt={title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <svg width="24" height="24" viewBox="0 0 28 28" fill="none" opacity="0.4">
            <path d="M4 20l6-8 5 6 4-4 5 6" stroke="#6b7280" strokeWidth="1.5"
              strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="9" cy="10" r="2.5" fill="#6b7280" />
          </svg>
        )}
      </div>

      <div style={{ flex: 1 }}>
        <p style={{ fontSize: 14.5, fontWeight: 600, color: T, marginBottom: 6, lineHeight: 1.3, fontFamily: FONT_MONO_STACK }}>{title}</p>
        <p style={{ fontSize: 13, color: T, lineHeight: 1.4, marginBottom: 10, fontFamily: FONT_SANS_STACK }}>{desc}</p>
        <p style={{ fontSize: 13, color: T, textDecoration: 'underline', fontFamily: FONT_MONO_STACK }}>Read</p>
      </div>
    </div>
  );
}

function ViewMore() {
  const [hov, setHov] = useState(false);
  return (
    <button
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex', alignItems: 'center',
        gap: 6, marginTop: 24,
        background: 'transparent', border: 'none',
        padding: 0, cursor: 'pointer',
        fontSize: 14.5, fontWeight: 600,
        color: hov ? P : T,
        transition: 'color 0.15s',
      }}
    >
      View More <ChevronRight />
    </button>
  );
}

/* ΓöÇΓöÇΓöÇ Hero collage: CortexCraft Figma template node 2479:4390 ΓöÇΓöÇΓöÇ */
function HeroFloatingIconAdvanced3d() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 3L4 7v10l8 4 8-4V7l-8-4z" stroke="#0528fc" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M12 11V3M12 11l7-4M12 11l-7-4M12 12v11" stroke="#0528fc" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  );
}

function HeroFloatingIconSmile() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="#0528fc" strokeWidth="1.5" />
      <path d="M8 14c2 2 8 2 10 0" stroke="#0528fc" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="9" cy="10" r="1" fill="#0528fc" />
      <circle cx="15" cy="10" r="1" fill="#0528fc" />
    </svg>
  );
}

function HeroFloatingIconProbe() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M14 4l6 6-8 11-8-8 11-9z" stroke="#0528fc" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M17 8l4 4" stroke="#0528fc" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function HeroFloatingIconClipboard() {
  return (
    <svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M5 2h6v2H5V2zM4 4h8v10H4V4zM6 8h4M6 10h4" stroke="#0528fc" strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="8" cy="12" r="1" fill="#0528fc" />
    </svg>
  );
}

function HeroCollageGlassCard({ icon, title, subtitle }) {
  return (
    <div style={{
      position: 'absolute',
      left: 24,
      right: 24,
      bottom: 24,
      display: 'flex',
      alignItems: 'center',
      gap: 16,
      padding: 21,
      borderRadius: 24,
      border: '1px solid rgba(229,229,229,0.5)',
      background: 'rgba(255,255,255,0.9)',
      backdropFilter: 'blur(6px)',
      WebkitBackdropFilter: 'blur(6px)',
      boxSizing: 'border-box',
      fontFamily: FONT_SANS_STACK,
    }}
    >
      <div style={{
        width: 48,
        height: 48,
        borderRadius: 16,
        background: 'rgba(0,0,0,0.05)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
      >
        {icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{
          margin: 0,
          fontSize: 14,
          fontWeight: 700,
          color: '#1a1a1a',
          lineHeight: '20px',
          fontFamily: FONT_MONO_STACK,
        }}
        >{title}</p>
        <p style={{
          margin: 0,
          fontSize: 12,
          color: '#666',
          lineHeight: '16px',
          fontFamily: FONT_SANS_STACK,
        }}
        >{subtitle}</p>
      </div>
      <div style={{
        width: 32,
        height: 32,
        borderRadius: 9999,
        background: '#dcfce7',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
      >
        <svg width="12" height="10" viewBox="0 0 12 10" fill="none" aria-hidden>
          <path d="M1 5l3 3 7-7" stroke="#15803d" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}

function HeroCollageSlide({ img, title, subtitle, FloatingIcon }) {
  return (
    <div className="hero-collage-slide-inner">
      <div style={{
        position: 'relative',
        borderRadius: 32,
        overflow: 'hidden',
        boxShadow: '0px 20px 40px -10px rgba(0,0,255,0.15)',
        height: '100%',
      }}
      >
        <div className="hero-collage-image-frame" style={{ height: 480, position: 'relative', background: '#e5e7eb' }}>
          <img
            alt=""
            src={img}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
          <HeroCollageGlassCard
            title={title}
            subtitle={subtitle}
            icon={<FloatingIcon />}
          />
        </div>
      </div>
    </div>
  );
}

function HeroSection({ onLoginClick }) {
  const [viewHov, setViewHov] = useState(false);
  const [bookHov, setBookHov] = useState(false);
  const [heroCollagePaused, setHeroCollagePaused] = useState(false);
  const heroCollageStripRef = useRef(null);

  const collageSlides = useMemo(() => ([
    {
      img: hero1,
      title: 'Advanced 3D Imaging',
      subtitle: 'Precision diagnostics for perfect results',
      FloatingIcon: HeroFloatingIconAdvanced3d,
    },
    {
      img: hero2,
      title: 'Cosmetic & Smile Design',
      subtitle: 'Transform your smile with personalized treatments',
      FloatingIcon: HeroFloatingIconSmile,
    },
    {
      img: diff1,
      title: 'Expert Clinical Care',
      subtitle: 'Experienced professionals dedicated to your comfort',
      FloatingIcon: HeroFloatingIconProbe,
    },
    {
      img: diff3,
      title: 'Comprehensive Diagnostics',
      subtitle: 'Thorough evaluations for accurate treatment planning',
      FloatingIcon: HeroFloatingIconClipboard,
    },
  ]), []);

  /* Figma 2723:477 row — auto-advance with fixed stride + gap; instant scroll at 500ms; loops to start */
  useEffect(() => {
    const el = heroCollageStripRef.current;
    if (!el || heroCollagePaused || collageSlides.length < 2) return;
    let reducedMotion = false;
    try {
      reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    } catch {
      reducedMotion = false;
    }
    if (reducedMotion) return;

    const STEP_MS = 2000;

    const tick = () => {
      const slides = el.querySelectorAll(':scope > .hero-collage-slide-inner');
      if (!slides.length) return;
      const cs = window.getComputedStyle(el);
      const gap = Number.parseFloat(cs.columnGap || cs.gap || '53') || 53;
      const stride = slides[0].getBoundingClientRect().width + gap;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 4) return;
      const nextLeft = el.scrollLeft + stride;
      /* instant steps so rapid interval completes before next tick; wraps to loop */
      if (nextLeft >= maxScroll - 2) el.scrollTo({ left: 0, behavior: 'auto' });
      else el.scrollTo({ left: nextLeft, behavior: 'auto' });
    };

    const id = window.setInterval(tick, STEP_MS);
    return () => window.clearInterval(id);
  }, [heroCollagePaused, collageSlides.length]);

  const scrollToExpertTreatments = () => {
    document.getElementById('expert-treatments')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="hero-figma-root" style={{
      position: 'relative',
      background: 'rgba(28,194,255,0.15)',
      padding: 'clamp(72px, 12vw, 160px) clamp(28px, 5vw, 48px) clamp(64px, 10vw, 128px)',
      overflow: 'hidden',
      fontFamily: FONT_SANS_STACK,
    }}
    >
      <div
        aria-hidden
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.4,
          pointerEvents: 'none',
          backgroundImage: HERO_FIGMA_GRADIENT,
          backgroundSize: 'cover',
        }}
      />

      <div style={{ maxWidth: 1500, margin: '0 auto', position: 'relative', zIndex: 1 }}>
        <div className="hero-figma-row" style={{
          display: 'flex',
          flexWrap: 'nowrap',
          gap: 64,
          alignItems: 'center',
          width: '100%',
        }}
        >
          <div style={{ flex: '1 1 360px', minWidth: 0, position: 'relative' }}>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '9px 17px',
              borderRadius: 9999,
              background: W,
              border: '1px solid #e5e5e5',
              boxShadow: '0px 1px 1px rgba(0,0,0,0.05)',
              marginBottom: 48,
            }}
            >
              <span style={{ width: 8, height: 8, borderRadius: 9999, background: HF, flexShrink: 0 }} />
              <span style={{
                fontSize: 12,
                fontWeight: 600,
                color: HF,
                letterSpacing: '0.6px',
                textTransform: 'uppercase',
                fontFamily: FONT_MONO_STACK,
              }}
              >ACCEPTING NEW PATIENTS</span>
            </div>

            <h2 className="hero-figma-heading" style={{
              fontSize: 56,
              fontWeight: 700,
              color: '#1a1a1a',
              lineHeight: 1.1,
              letterSpacing: '-1.4px',
              margin: '0 0 24px',
              fontFamily: FONT_MONO_STACK,
            }}
            >
              <span>Forty years of </span>
              <span style={{ color: HF }}>trusted smiles</span>
              <span>. Digitally perfected.</span>
            </h2>

            <p style={{
              fontSize: 18,
              color: '#666',
              lineHeight: '29.25px',
              margin: '0 0 32px',
              maxWidth: 576,
              fontFamily: FONT_SANS_STACK,
            }}
            >
              Since 1986, we&apos;ve built something real. Now we&apos;ve made it better.
              Advanced 3D imaging, hospital-grade sterilization, and the kind of care
              that doesn&apos;t fade.
            </p>

            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center', marginBottom: 24 }}>
              <button
                type="button"
                onClick={onLoginClick}
                onMouseEnter={() => setBookHov(true)}
                onMouseLeave={() => setBookHov(false)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  minWidth: 220,
                  padding: '10px 20px',
                  borderRadius: 8,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 16,
                  fontWeight: 600,
                  color: W,
                  background: bookHov ? HF_D : HF,
                  transition: 'background 0.15s ease, transform 0.15s ease',
                  fontFamily: FONT_MONO_STACK,
                  flex: '1 1 200px',
                }}
              >
                Book a Consultation
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
                  <path d="M5 3l5 4-5 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button
                type="button"
                onClick={scrollToExpertTreatments}
                onMouseEnter={() => setViewHov(true)}
                onMouseLeave={() => setViewHov(false)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: 220,
                  padding: '10px 20px',
                  borderRadius: 8,
                  cursor: 'pointer',
                  fontSize: 16,
                  fontWeight: 600,
                  color: HF,
                  background: W,
                  border: viewHov ? `2px solid ${HF_D}` : `1px solid ${HF}`,
                  transition: 'border 0.15s ease, transform 0.15s ease',
                  fontFamily: FONT_MONO_STACK,
                  flex: '1 1 200px',
                  boxSizing: 'border-box',
                }}
              >
                View Services
              </button>
            </div>

            <div style={{
              paddingTop: 16,
              borderTop: '1px solid rgba(229,229,229,0.6)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '16px 24px',
              alignItems: 'center',
            }}
            >
              <div style={{ display: 'flex', alignItems: 'center' }}>
                {[
                  { src: com1 },
                  { src: com2 },
                  { src: partner },
                ].map((a, idx) => (
                  <div
                    key={`${idx}-${String(a.src)}`}
                    style={{
                      marginRight: idx < 2 ? -12 : 0,
                      width: 40,
                      height: 40,
                      borderRadius: 9999,
                      border: '2px solid #fff',
                      overflow: 'hidden',
                      flexShrink: 0,
                    }}
                  >
                    <img src={a.src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                ))}
                <div style={{
                  width: 40,
                  height: 40,
                  borderRadius: 9999,
                  border: '2px solid #fff',
                  background: '#e8f4ff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
                >
                  <span style={{ fontSize: 12, fontWeight: 700, color: HF }}>5k+</span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <svg key={star} width="16" height="16" viewBox="0 0 24 24" aria-hidden style={{ flexShrink: 0 }}>
                      <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" fill="#facc15" />
                    </svg>
                  ))}
                </div>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 500, color: '#1a1a1a', lineHeight: '20px' }}>
                  4.9/5 from 2,000+ reviews on Practo
                </p>
              </div>
            </div>
          </div>

          {/* Outer clips rounded corners; inner scrollport must have minWidth:0 so flex doesn’t stretch to fit all slides */}
          <div
            className="hero-figma-carousel"
            style={{
              flex: '0 1 653px',
              width: '100%',
              maxWidth: 653,
              minWidth: 0,
              height: 480,
              borderRadius: 30,
              overflow: 'hidden',
              boxSizing: 'border-box',
            }}
            onMouseEnter={() => setHeroCollagePaused(true)}
            onMouseLeave={() => setHeroCollagePaused(false)}
            onFocusCapture={() => setHeroCollagePaused(true)}
            onBlurCapture={(ev) => {
              if (!ev.currentTarget.contains(ev.relatedTarget)) setHeroCollagePaused(false);
            }}
          >
            <div
              ref={heroCollageStripRef}
              className="hero-collage-strip"
              role="region"
              aria-roledescription="carousel"
              aria-label="Featured services gallery"
              tabIndex={0}
              style={{
                height: '100%',
                width: '100%',
                overflowX: 'auto',
                overflowY: 'hidden',
                overscrollBehaviorX: 'contain',
                WebkitOverflowScrolling: 'touch',
                touchAction: 'pan-x',
              }}
            >
              {collageSlides.map((slide) => (
                <HeroCollageSlide key={slide.title} {...slide} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* CortexCraft template node 2479:4460 — Expert treatments grid (replaces blue stats strip) */
function ExpertTreatmentsSection() {
  const scrollToExpertTreatments = () => {
    document.getElementById('expert-treatments')?.scrollIntoView({ behavior: 'smooth' });
  };

  const cards = [
    {
      icon: dentistryIcon,
      title: 'General Dentistry',
      body: ["Preventive care, cleanings, and routine exams to maintain your perfect smile."],
      alt: 'General dentistry',
    },
    {
      icon: surgicalIcon,
      title: 'Dental Implants',
      body: [
        'Permanent, natural-looking solutions for',
        'missing teeth using advanced',
        'placement.',
      ],
      alt: 'Dental implants',
    },
    {
      icon: straightenIcon,
      title: 'Cosmetic Treatments',
      body: ['Veneers, whitening, and smile makeovers designed specifically for', 'you.'],
      alt: 'Cosmetic treatments',
    },
    {
      icon: relumeIcon,
      title: 'Pediatric Care',
      body: ['Gentle, fun, and educational dental visits tailored for children of all ages.'],
      alt: 'Pediatric care',
    },
  ];

  return (
    <section
      id="expert-treatments"
      style={{
        background: W,
        width: '100%',
        padding: 'clamp(64px, 12vw, 96px) 0',
        fontFamily: FONT_SANS_STACK,
      }}
    >
      <div style={{
        maxWidth: 1440,
        margin: '0 auto',
        padding: '0 clamp(24px, 5vw, 48px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: 64,
      }}
      >
        <div style={{
          width: '100%',
          maxWidth: 768,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
        }}
        >
          <p style={{
            margin: '0 0 12px',
            fontSize: 14,
            fontWeight: 700,
            color: HF,
            letterSpacing: '0.7px',
            textTransform: 'uppercase',
            lineHeight: '20px',
          }}
          >COMPREHENSIVE CARE</p>
          <h2 style={{
            margin: '0 0 24px',
            fontSize: 40,
            fontWeight: 700,
            color: '#1a1a1a',
            lineHeight: '50px',
            letterSpacing: '-0.5px',
          }}
          >
            Expert Treatments for Every Need
          </h2>
          <div style={{
            padding: '0 clamp(12px, 4vw, 48px)',
            fontSize: 18,
            color: '#666',
            lineHeight: '28px',
            fontWeight: 400,
          }}
          >
            <p style={{ margin: 0 }}>
              From routine checkups to complex restorations, our specialists utilize the latest
              technology to ensure optimal oral health.
            </p>
          </div>
        </div>

        <div className="expert-treatments-row">
          {cards.map((c) => (
            <article
              key={c.title}
              className="expert-treatments-card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                background: '#f8fafc',
                border: '1px solid rgba(229,229,229,0.5)',
                borderRadius: 32,
                padding: 25,
                boxSizing: 'border-box',
                minHeight: '100%',
              }}
            >
              <div style={{ marginBottom: 24 }}>
                <div style={{
                  width: 56,
                  height: 56,
                  borderRadius: 24,
                  background: W,
                  boxShadow: '0px 1px 1px rgba(0,0,0,0.05)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                >
                  <img src={c.icon} alt={c.alt} style={{ width: 28, height: 28, objectFit: 'contain' }} />
                </div>
              </div>
              <h3 style={{
                margin: '0 0 12px',
                fontSize: 20,
                fontWeight: 700,
                color: '#1a1a1a',
                lineHeight: '28px',
              }}
              >{c.title}</h3>
              <div style={{
                flex: 1,
                marginBottom: 20,
                fontSize: 14,
                color: '#666',
                lineHeight: '20px',
                fontWeight: 400,
                width: '100%',
              }}
              >
                {c.body.map((line, idx) => (
                  <p key={idx} style={{ margin: 0 }}>
                    {line}
                  </p>
                ))}
              </div>
              <button
                type="button"
                onClick={scrollToExpertTreatments}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 0',
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  fontSize: 16,
                  fontWeight: 600,
                  color: HF,
                  transition: 'color 0.15s ease',
                  marginTop: 'auto',
                }}
                onMouseEnter={(ev) => { ev.currentTarget.style.color = HF_D; }}
                onMouseLeave={(ev) => { ev.currentTarget.style.color = HF; }}
              >
                Learn more
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
                  <path d="M5 3l5 4-5 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}



/* CortexCraft template node 2479:4540 — trust statistics strip (id=services anchor) */
function TrustStatisticsStrip() {
  const stats = [
    { value: '1986', label: 'ESTABLISHED' },
    { value: '20k+', label: 'SMILES RESTORED' },
    { value: '40+', label: 'YEARS CLINICAL AUTHORITY' },
    { value: '12', label: 'SPECIALISTS' },
    { value: '99%', label: 'SUCCESS RATE' },
  ];

  return (
    <section
      id="services"
      style={{
        position: 'relative',
        background: HF,
        padding: 'clamp(48px, 8vw, 80px) clamp(24px, 5vw, 48px)',
        fontFamily: FONT_SANS_STACK,
      }}
    >
      <div
        aria-hidden
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.1,
          pointerEvents: 'none',
          backgroundImage: STATS_SECTION_GRADIENT,
          backgroundSize: 'cover',
          backgroundRepeat: 'no-repeat',
        }}
      />
      <div className="clinical-stats-row">
        {stats.map((s, i) => (
          <div
            key={s.label}
            className="clinical-stat-cell"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              boxSizing: 'border-box',
              padding: '0 16px',
              borderLeft: i > 0 ? '1px solid rgba(255,255,255,0.12)' : undefined,
            }}
          >
            <p style={{
              margin: '0 0 8px',
              fontSize: 48,
              fontWeight: 700,
              color: '#fff',
              lineHeight: '40px',
            }}
            >
              {s.value}
            </p>
            <p style={{
              margin: 0,
              fontSize: 14,
              fontWeight: 500,
              color: 'rgba(255,255,255,0.7)',
              textTransform: 'uppercase',
              letterSpacing: '0.7px',
              lineHeight: '20px',
            }}
            >
              {s.label}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* CortexCraft template 2479:4563 — pediatric trust collage + copy */
function PediatricSection({ onLoginClick }) {
  const CARD_SHADOW = '0px 10px 40px -10px rgba(0, 0, 255, 0.08)';

  const bullets = [
    {
      title: 'First visits that feel calm',
      desc: 'We meet your child where they are, building trust before we touch a tooth.',
    },
    {
      title: 'Ongoing care partners',
      desc: 'Routine visits shaped like gentle check-ins with a team who already knows them.',
    },
    {
      title: 'Made for nervous days',
      desc: 'Pacing, reassurance, and clear kid-friendly explanations at every appointment.',
    },
  ];

  return (
    <section
      id="pediatric-care"
      style={{
        background: 'rgba(232, 244, 255, 0.3)',
        width: '100%',
        padding: 'clamp(64px, 12vw, 96px) clamp(24px, 5vw, 48px)',
        fontFamily: FONT_SANS_STACK,
      }}
    >
      <div className="pediatric-trust-shell">
        <div style={{ flex: '1 1 0', minWidth: 0 }}>
          <div className="pediatric-collage-grid">
            <div className="pediatric-collage-col-first">
              <div
                style={{
                  height: 256,
                  borderRadius: 32,
                  overflow: 'hidden',
                  boxShadow: CARD_SHADOW,
                  width: '100%',
                }}
              >
                <img
                  src={diff2}
                  alt="Dental team with child in clinic"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
              <div
                style={{
                  background: W,
                  border: '1px solid rgba(229, 229, 229, 0.5)',
                  borderRadius: 32,
                  padding: 25,
                  boxShadow: CARD_SHADOW,
                  width: '100%',
                  boxSizing: 'border-box',
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 9999,
                    background: '#dcfce7',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 8,
                  }}
                >
                  <img src={dentistryIcon} alt="" style={{ width: 16, height: 16, objectFit: 'contain' }} />
                </div>
                <h3
                  style={{
                    margin: '0 0 8px',
                    paddingTop: 8,
                    fontSize: 18,
                    fontWeight: 700,
                    color: '#1a1a1a',
                    lineHeight: '28px',
                  }}
                >
                  First visit playbook
                </h3>
                <p style={{ margin: 0, fontSize: 12, color: '#666', lineHeight: '16px' }}>
                  Gentle introductions first, exams second—trust before treatment.
                </p>
              </div>
            </div>

            <div className="pediatric-collage-col-second">
              <div
                style={{
                  background: HF,
                  borderRadius: 32,
                  padding: 24,
                  boxShadow: CARD_SHADOW,
                  width: '100%',
                  boxSizing: 'border-box',
                }}
              >
                <h3 style={{ margin: '0 0 8px', fontSize: 30, fontWeight: 700, color: W, lineHeight: '36px' }}>
                  Comfort first
                </h3>
                <p style={{ margin: 0, fontSize: 14, color: 'rgba(255,255,255,0.8)', lineHeight: '20px' }}>
                  A bright, reassuring space built for curious kids—and for parents who need honest answers fast.
                </p>
              </div>
              <div
                style={{
                  height: 256,
                  borderRadius: 32,
                  overflow: 'hidden',
                  boxShadow: CARD_SHADOW,
                  width: '100%',
                }}
              >
                <img
                  src={com1}
                  alt="Pediatric dental visit"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
            </div>
          </div>
        </div>

        <div style={{ flex: '1 1 0', minWidth: 0 }}>
          <p style={{
            margin: '0 0 12px',
            fontSize: 14,
            fontWeight: 700,
            color: HF,
            letterSpacing: '0.7px',
            textTransform: 'uppercase',
            lineHeight: '20px',
          }}
          >
            Pediatric Care
          </p>
          <h2 style={{
            margin: '0 0 24px',
            fontSize: 40,
            fontWeight: 700,
            color: '#1a1a1a',
            lineHeight: '50px',
            letterSpacing: '-0.5px',
          }}
          >
            The pediatric experience
          </h2>
          <div style={{ marginBottom: 24 }}>
            <p style={{ margin: 0, fontSize: 18, color: '#666', lineHeight: '28px', fontWeight: 400 }}>
              Children come in nervous. They leave smiling. That&apos;s the handshake we make with every parent—a promise kept across every milestone smile.
            </p>
          </div>

          <ul style={{
            listStyle: 'none',
            padding: 0,
            margin: '0 0 28px',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
          >
            {bullets.map((b) => (
              <li key={b.title} style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                <div style={{
                  flexShrink: 0,
                  marginTop: 4,
                  width: 24,
                  height: 24,
                  borderRadius: 9999,
                  background: 'rgba(5, 40, 252, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                >
                  <svg width="11" height="9" viewBox="0 0 11 9" fill="none" aria-hidden>
                    <path
                      d="M1 4.52L4.38 8L10 1"
                      stroke={HF}
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <div>
                  <p style={{
                    margin: '0 0 4px',
                    fontSize: 16,
                    fontWeight: 700,
                    color: '#1a1a1a',
                    lineHeight: '24px',
                  }}
                  >
                    {b.title}
                  </p>
                  <p style={{ margin: 0, fontSize: 14, color: '#666', lineHeight: '20px' }}>{b.desc}</p>
                </div>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={onLoginClick}
            style={{
              padding: '10px 22px',
              borderRadius: 8,
              border: 'none',
              background: HF,
              color: W,
              fontSize: 16,
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'background 0.15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = HF_D; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = HF; }}
          >
            Book a pediatric visit
          </button>
        </div>
      </div>
    </section>
  );
}

/* CortexCraft Figma 2544:1234 — Difference / Why we stand apart (3-col collage row) */
function ImplantsSection() {
  const [ctaHov, setCtaHov] = useState(false);

  const scrollToExpertTreatments = () => {
    document.getElementById('expert-treatments')?.scrollIntoView({ behavior: 'smooth' });
  };

  const pillars = [
    {
      title: 'Data stays with us',
      desc: 'Your records are yours alone, secured and never shared with platforms that don\'t deserve them.',
      img: diff1,
      alt: 'Clinical imaging',
      radius: 20,
      tallCrop: true,
    },
    {
      title: 'Surgical precision',
      desc: 'Hospital-grade sterilization and operating theater standards, every single time.',
      img: diff2,
      alt: 'Surgical care',
      radius: 20,
      tallCrop: false,
    },
    {
      title: 'Personal attention',
      desc: "You're not a number here. You're someone we've known for years, or someone we're getting to know.",
      img: diff3,
      alt: 'Dentist with patient',
      radius: 32,
      tallCrop: false,
    },
  ];

  return (
    <section
      style={{
        background: HF,
        width: '100%',
        padding: 'clamp(64px, 12vw, 96px) clamp(24px, 5vw, 64px)',
        fontFamily: FONT_SANS_STACK,
      }}
    >
      <div style={{
        maxWidth: 1280,
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 24,
      }}
      >
        <div style={{ maxWidth: 768, textAlign: 'center' }}>
          <p style={{
            margin: '0 0 16px',
            fontSize: 14,
            fontWeight: 600,
            color: W,
            textTransform: 'uppercase',
            lineHeight: 1.5,
          }}
          >
            Difference
          </p>
          <h2 style={{
            margin: '0 0 24px',
            fontSize: 40,
            fontWeight: 600,
            color: W,
            lineHeight: 1.2,
            letterSpacing: '-0.4px',
          }}
          >
            Why we stand apart
          </h2>
          <p style={{
            margin: 0,
            fontSize: 18,
            fontWeight: 400,
            color: W,
            lineHeight: 1.5,
          }}
          >
            We don&apos;t cut corners. We don&apos;t outsource your data. We don&apos;t settle
            for less than hospital standards in a dental chair.
          </p>
        </div>

        <div className="difference-three-col-row">
          {pillars.map((c) => (
            <div
              key={c.title}
              className="difference-three-col-item"
              style={{
                flex: '1 1 0',
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <div
                className="difference-three-col-photo"
                style={{
                  position: 'relative',
                  height: 166,
                  width: '100%',
                  maxWidth: 280,
                  borderRadius: c.radius,
                  overflow: 'hidden',
                }}
              >
                <img
                  src={c.img}
                  alt={c.alt}
                  style={{
                    position: 'absolute',
                    left: 0,
                    width: '100%',
                    height: c.tallCrop ? '253%' : '100%',
                    top: c.tallCrop ? '-38%' : 0,
                    objectFit: 'cover',
                    objectPosition: 'center center',
                  }}
                />
              </div>
              <div style={{ textAlign: 'center', width: '100%' }}>
                <h3 style={{
                  margin: '0 0 6px',
                  fontSize: 28,
                  fontWeight: 600,
                  color: W,
                  lineHeight: 1.3,
                  letterSpacing: '-0.28px',
                }}
                >
                  {c.title}
                </h3>
                <p style={{
                  margin: 0,
                  fontSize: 16,
                  fontWeight: 400,
                  color: 'rgba(255,255,255,0.92)',
                  lineHeight: 1.5,
                }}
                >
                  {c.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={scrollToExpertTreatments}
          onMouseEnter={() => setCtaHov(true)}
          onMouseLeave={() => setCtaHov(false)}
          style={{
            width: '100%',
            maxWidth: 246,
            marginTop: 0,
            padding: '8px 12px',
            borderRadius: 8,
            border: `1px solid ${HF}`,
            background: ctaHov ? '#f8fafc' : W,
            color: HF,
            fontSize: 16,
            fontWeight: 600,
            lineHeight: '24px',
            cursor: 'pointer',
            transition: 'background 0.15s',
          }}
        >
          View Treatments
        </button>
      </div>
    </section>
  );
}
/* CortexCraft Figma 2488:4903 — editorial split (Comfort / Pediatric experience — matches template) */
function ComplexitySection() {
  const [ctaHov, setCtaHov] = useState(false);

  const scrollToPediatricAnchor = () => {
    document.getElementById('pediatric-care')?.scrollIntoView({ behavior: 'smooth' });
  };

  const visitPoints = [
    {
      title: 'First visit',
      desc: 'We meet your child where they are, building trust before we build teeth.',
    },
    {
      title: 'Ongoing care',
      desc: 'Regular visits that feel less like appointments and more like check-ins with someone who knows them.',
    },
  ];

  return (
    <section
      style={{
        background: W,
        width: '100%',
        fontFamily: FONT_SANS_STACK,
      }}
    >
      <div className="complexity-split-outer">
        <div className="complexity-split-row">
          <div className="complexity-split-copy">
            <div style={{
              maxWidth: 560,
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              gap: 32,
              boxSizing: 'border-box',
            }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 32, width: '100%' }}>
                <div style={{
                  width: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  gap: 16,
                }}
                >
                  <p style={{
                    margin: 0,
                    fontSize: 14,
                    fontWeight: 600,
                    color: HF,
                    textTransform: 'uppercase',
                    lineHeight: 1.5,
                    letterSpacing: 'normal',
                  }}
                  >
                    Comfort
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, width: '100%', color: T }}>
                    <h2 style={{
                      margin: 0,
                      fontSize: 40,
                      fontWeight: 500,
                      lineHeight: 1.2,
                      letterSpacing: '-0.4px',
                    }}
                    >
                      The pediatric experience
                    </h2>
                    <p style={{
                      margin: 0,
                      fontSize: 18,
                      fontWeight: 400,
                      lineHeight: 1.5,
                    }}
                    >
                      Children come in nervous. They leave smiling. That&apos;s the handshake we make with every parent—a promise kept.
                    </p>
                  </div>
                </div>

                <div style={{ width: '100%' }}>
                  <div className="complexity-split-features complexity-split-features--padded-row">
                    {visitPoints.map((v) => (
                      <div
                        key={v.title}
                        className="complexity-split-feature-col"
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'flex-start',
                          gap: 16,
                          minWidth: 0,
                          color: T,
                        }}
                      >
                        <p style={{
                          margin: 0,
                          fontSize: 20,
                          fontWeight: 500,
                          lineHeight: 1.4,
                          letterSpacing: '-0.2px',
                          width: '100%',
                        }}
                        >
                          {v.title}
                        </p>
                        <p style={{
                          margin: 0,
                          fontSize: 16,
                          fontWeight: 400,
                          lineHeight: 1.5,
                          width: '100%',
                        }}
                        >
                          {v.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div style={{ paddingTop: 16, width: '100%' }}>
                <button
                  type="button"
                  onClick={scrollToPediatricAnchor}
                  onMouseEnter={() => setCtaHov(true)}
                  onMouseLeave={() => setCtaHov(false)}
                  style={{
                    width: 312,
                    maxWidth: '100%',
                    boxSizing: 'border-box',
                    padding: '8px 16px',
                    borderRadius: 8,
                    border: `1px solid ${HF}`,
                    background: ctaHov ? '#f8fafc' : W,
                    color: HF,
                    fontSize: 16,
                    fontWeight: 600,
                    lineHeight: '24px',
                    cursor: 'pointer',
                    transition: 'background 0.15s',
                  }}
                >
                  View Our Pediatric Service
                </button>
              </div>
            </div>
          </div>

          <div className="complexity-split-media">
            <img src={com1} alt="Pediatric dentist caring for a child in the clinic" />
          </div>
        </div>
      </div>
    </section>
  );
}

/* CortexCraft Figma 2488:4839 — Timeline / 19 */
function TimelineSection({ onLoginClick }) {
  const HISTORY_INK = '#191919';

  const [ctaHov, setCtaHov] = useState(false);

  const milestones = [
    { year: '1986', desc: 'Dr. Uttamchand Kincha opened the first clinic with precision and care.', img: his1 },
    { year: '2003', desc: 'Moved to Jayanagar, expanded the team, and deepened the practice.', img: his2 },
    { year: '2015', desc: 'Added pediatric wing with Dr. Rohit, making children\'s dentistry gentle.', img: his3 },
    { year: '2024', desc: 'Installed 3D imaging and hospital-grade operating theater for advanced work.', img: his4 },
    { year: '2026', desc: 'Moved to data sovereignty, keeping all records secure and private.', img: his5 },
  ];

  return (
    <section
      style={{
        background: 'rgba(28, 194, 255, 0.1)',
        width: '100%',
        padding: 'clamp(64px, 12vw, 96px) clamp(24px, 5vw, 64px)',
        fontFamily: FONT_SANS_STACK,
      }}
    >
      <div className="timeline-v19-shell">

        {/* Header + CTA (Figma spacing: 32 inner, 80 to timeline) */}
        <div style={{
          width: '100%',
          maxWidth: 906,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 32,
        }}
        >
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 16,
            width: '100%',
            maxWidth: 830,
            textAlign: 'center',
          }}
          >
            <p style={{
              margin: 0,
              fontSize: 16,
              fontWeight: 600,
              color: HISTORY_INK,
              textTransform: 'uppercase',
              lineHeight: 1.5,
            }}
            >
              History
            </p>
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 24,
              width: '100%',
              color: HISTORY_INK,
            }}
            >
              <h2 style={{
                margin: 0,
                fontSize: 40,
                fontWeight: 600,
                lineHeight: 1.2,
                letterSpacing: '-0.4px',
              }}
              >
                Four decades built on steady hands
              </h2>
              <p style={{
                margin: 0,
                fontSize: 18,
                fontWeight: 400,
                lineHeight: 1.5,
              }}
              >
                The practice began with one dentist and a vision. It grew because people
                trusted it. Now it&apos;s built for the future.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLoginClick}
            onMouseEnter={() => setCtaHov(true)}
            onMouseLeave={() => setCtaHov(false)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              width: '100%',
              maxWidth: 246,
              padding: '8px 16px',
              borderRadius: 8,
              border: 'none',
              cursor: 'pointer',
              fontSize: 16,
              fontWeight: 600,
              lineHeight: '24px',
              color: W,
              background: ctaHov ? HF_D : HF,
              transition: 'background 0.15s',
            }}
          >
            Explore About Us
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden>
              <path
                d="M4.75 11L9 7 4.75 3"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>

        {/* Five-column milestone stacks */}
        <div className="timeline-v19-row">
          {milestones.map((m) => (
            <div key={m.year} className="timeline-v19-col">
              <div
                className="timeline-v19-thumb"
                style={{
                  borderRadius: 32,
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                <img src={m.img} alt={m.year} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              </div>

              <div className="timeline-v19-connector">
                <div className="timeline-v19-divider" aria-hidden />
                <div className="timeline-v19-dot" aria-hidden />
                <div className="timeline-v19-divider" aria-hidden />
              </div>

              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                padding: '0 8px',
                textAlign: 'center',
                color: HISTORY_INK,
                width: '100%',
              }}
              >
                <p style={{
                  margin: 0,
                  fontSize: 28,
                  fontWeight: 500,
                  lineHeight: 1.4,
                  letterSpacing: '-0.28px',
                  width: '100%',
                }}
                >
                  {m.year}
                </p>
                <p style={{
                  margin: 0,
                  fontSize: 16,
                  fontWeight: 400,
                  lineHeight: 1.5,
                  width: '100%',
                }}
                >
                  {m.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}

/* CortexCraft Figma 2479:4284 — Section testimonial (centered stack + avatar row) */
function TestimonialSection() {
  const INK = '#1a1a1a';

  const quoteParagraphStyle = {
    margin: 0,
    fontSize: 30,
    fontWeight: 500,
    fontFamily: FONT_SANS_STACK,
    color: INK,
    lineHeight: '36px',
    textAlign: 'center',
  };

  return (
    <section style={{
      background: W,
      padding: 'clamp(72px, 12vw, 96px) clamp(24px, 14vw, 120px)',
      borderTop: `1px solid ${BD}`,
      fontFamily: FONT_SANS_STACK,
    }}
    >
      <div style={{
        maxWidth: 896,
        margin: '0 auto',
        padding: '0 24px',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 32,
      }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 19 }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <svg key={i} width="23" height="21" viewBox="0 0 22 22" fill="none" style={{ display: 'block', marginRight: i < 5 ? 4 : 0 }}>
              <path d="M11 2l2.5 6.5H20l-5.3 4 2 6.5L11 15l-5.7 4 2-6.5L2 8.5h6.5L11 2z" fill="#111827" />
            </svg>
          ))}
        </div>

        <blockquote style={{ margin: 0, padding: 0, border: 'none', width: '100%' }}>
          <p style={quoteParagraphStyle}>
            &ldquo;The level of care and professionalism at Khincha Dental is unmatched. They transformed my smile with implants, and the entire process was seamless and pain-free. I highly recommend their specialized team.&rdquo;
          </p>
        </blockquote>

        <div style={{
          display: 'flex',
          gap: 16,
          alignItems: 'center',
          justifyContent: 'center',
          paddingTop: 8,
          flexWrap: 'wrap',
        }}
        >
          <div style={{
            width: 80,
            height: 80,
            flexShrink: 0,
            borderRadius: 9999,
            overflow: 'hidden',
            boxShadow: '0px 1px 2px rgba(0, 0, 0, 0.05)',
          }}
          >
            <img src={testimonialImg} alt="Priya Sharma, implant patient" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          </div>
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            textAlign: 'left',
            gap: 0,
          }}
          >
            <p style={{ margin: 0, fontSize: 16, fontWeight: 700, color: INK, lineHeight: '24px' }}>Priya Sharma</p>
            <p style={{
              margin: 0,
              fontSize: 14,
              fontWeight: 500,
              fontStyle: 'italic',
              color: '#111827',
              lineHeight: '20px',
            }}
            >
              Self, Implant
            </p>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 400, color: '#666', lineHeight: '20px' }}>
              Implant Patient
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* CortexCraft Figma 2479:4770 — Contact / 14 (light banner + embedded map; no Figma map raster) */
function FullImageSection() {
  const envSrc = typeof import.meta.env.VITE_GOOGLE_MAPS_EMBED_URL === 'string'
    ? import.meta.env.VITE_GOOGLE_MAPS_EMBED_URL.trim()
    : '';
  const mapSrc = envSrc || DEFAULT_GOOGLE_MAPS_EMBED;

  const ink = '#191919';
  const rowTxt = {
    fontSize: 18,
    fontWeight: 400,
    fontFamily: FONT_SANS_STACK,
    color: CONTACT_MAP_MUTED,
    lineHeight: '20px',
    margin: 0,
    textDecoration: 'none',
  };

  const iconStroke = ink;

  return (
    <section
      className="contact-map-14-section"
      style={{
        width: '100%',
        boxSizing: 'border-box',
        background: 'rgba(28, 194, 255, 0.1)',
        paddingTop: 'clamp(56px, 10vw, 112px)',
        paddingBottom: 'clamp(56px, 10vw, 112px)',
        paddingLeft: 'clamp(24px, 6vw, 64px)',
        paddingRight: 'clamp(24px, 6vw, 64px)',
      }}
    >
      <div className="contact-map-14-inner">
        <div className="contact-map-14-copy">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <p style={{
              margin: 0,
              fontFamily: FONT_MONO_STACK,
              fontWeight: 600,
              fontSize: 16,
              lineHeight: 1.5,
              color: ink,
            }}
            >
              Contact Info
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p style={{
                margin: 0,
                fontFamily: FONT_MONO_STACK,
                fontWeight: 500,
                fontSize: 'clamp(28px, 5vw, 40px)',
                lineHeight: 1.2,
                letterSpacing: '-0.4px',
                color: ink,
              }}
              >
                Get in touch
              </p>
              <p style={{
                margin: 0,
                fontFamily: FONT_SANS_STACK,
                fontWeight: 400,
                fontSize: 18,
                lineHeight: 1.5,
                color: ink,
              }}
              >
                We&apos;re here in Jayanagar, ready to help.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 380 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div style={{ paddingTop: 4, flexShrink: 0 }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M12 21s-8-5.33-8-11a8 8 0 1116 0c0 5.67-8 11-8 11z" stroke={iconStroke} strokeWidth="1.5" strokeLinejoin="round" />
                  <circle cx="12" cy="10" r="3" stroke={iconStroke} strokeWidth="1.5" />
                </svg>
              </div>
              <span style={{ ...rowTxt, maxWidth: 280 }}>
                Kincha Dental Centre, Jayanagar, Bangalore
              </span>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  stroke={iconStroke}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M22 16.92v3a2 2 0 01-2.18 2 19.8 19.8 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.8 19.8 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.362 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.915.583 2.81.699A2 2 0 0122 16.92z"
                />
              </svg>
              <a href="tel:+918040005000" style={rowTxt}>+91 80 4000 5000</a>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2" stroke={iconStroke} strokeWidth="1.5" />
                <path d="M3 7l9 7 9-7" stroke={iconStroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <a href="mailto:hello@kdcentre.com" style={rowTxt}>hello@kdcentre.com</a>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', paddingTop: 8 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke={iconStroke} strokeWidth="1.5" />
                <path d="M12 7v6l4 2" stroke={iconStroke} strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <div style={{ ...rowTxt, fontSize: 14 }}>
                <p style={{ margin: '0 0 0 0', lineHeight: '20px' }}>Mon - Fri: 8:00 AM - 6:00 PM</p>
                <p style={{ margin: 0, lineHeight: '20px' }}>Sat: 9:00 AM - 2:00 PM</p>
              </div>
            </div>
          </div>
        </div>

        <div className="contact-map-14-map-wrap">
          <iframe
            title="Kincha Dental Centre map"
            src={mapSrc}
            loading="lazy"
            allowFullScreen
            referrerPolicy="no-referrer-when-downgrade"
            className="contact-map-14-iframe"
          />
        </div>
      </div>
    </section>
  );
}

/* CortexCraft Figma 2479:4631 — CTA Section (centered; no map) */
function ContactSection({ onLoginClick }) {
  return (
    <section style={{
      background: HF,
      padding: '80px 0',
      width: '100%',
      boxSizing: 'border-box',
    }}
    >
      <div style={{
        maxWidth: 1440,
        margin: '0 auto',
        padding: '0 clamp(20px, 5vw, 48px)',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 24,
        width: '100%',
      }}
      >
        <div style={{ width: '100%', textAlign: 'center' }}>
          <h2 style={{
            margin: 0,
            fontFamily: FONT_SANS_STACK,
            fontWeight: 700,
            fontSize: 'clamp(28px, 5vw, 40px)',
            lineHeight: '36px',
            color: '#fff',
          }}
          >
            Ready to Transform Your Smile?
          </h2>
        </div>

        <div style={{
          maxWidth: 672,
          width: '100%',
          paddingBottom: 16,
          textAlign: 'center',
        }}
        >
          <p style={{
            margin: 0,
            fontFamily: FONT_SANS_STACK,
            fontWeight: 400,
            fontSize: 18,
            lineHeight: '28px',
            color: 'rgba(255, 255, 255, 0.8)',
          }}
          >
            Schedule a consultation today and take the first step towards optimal oral
          </p>
          <p style={{
            margin: 0,
            fontFamily: FONT_SANS_STACK,
            fontWeight: 400,
            fontSize: 18,
            lineHeight: '28px',
            color: 'rgba(255, 255, 255, 0.8)',
          }}
          >
            health with our expert team.
          </p>
        </div>

        <button
          type="button"
          onClick={onLoginClick}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            padding: '8px 24px',
            background: '#fff',
            border: `1px solid ${HF}`,
            borderRadius: 8,
            cursor: 'pointer',
            fontFamily: FONT_SANS_STACK,
            fontWeight: 700,
            fontSize: 16,
            lineHeight: '24px',
            color: HF,
            transition: 'background 0.15s, transform 0.15s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = '#f3f6ff';
            e.currentTarget.style.transform = 'translateY(-1px)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = '#fff';
            e.currentTarget.style.transform = 'translateY(0)';
          }}
        >
          Book Your Appointment Now
          <svg width="14" height="16" viewBox="0 0 14 16" fill="none" aria-hidden="true">
            <rect x="1" y="2.5" width="12" height="11.5" rx="1.5" stroke={HF} strokeWidth="1.2" />
            <path d="M1 5.5h12" stroke={HF} strokeWidth="1.2" />
            <path d="M10 2.5v3M4 2.5v3" stroke={HF} strokeWidth="1.2" strokeLinecap="round" />
            <path
              d="M4 9.5l2 2 4.5-4.5"
              stroke={HF}
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </section>
  );
}

/* CortexCraft Figma 2479:4301 — multi-column Footer */
function Footer() {
  const FOOTER_INK = '#000806';

  const quickLinks = [
    'About Us',
    'Our Team',
    'Patient Info',
    'Fees & Pricing',
    'Contact Us',
  ];
  const services = [
    'General Dentistry',
    'Cosmetic Treatments',
    'Dental Implants',
    'Orthodontics',
    'Pediatric Care',
  ];
  /* Facebook, Instagram, LinkedIn — Figma */
  const socials = [
    { label: 'Facebook', path: 'M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z' },
    { label: 'Instagram', path: 'M16 2H8C4.7 2 2 4.7 2 8v8c0 3.3 2.7 6 6 6h8c3.3 0 6-2.7 6-6V8c0-3.3-2.7-6-6-6zm-4 14a4 4 0 110-8 4 4 0 010 8zm5-9.5a1 1 0 110-2 1 1 0 010 2z' },
    { label: 'LinkedIn', path: 'M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6zM2 9h4v12H2z M4 6a2 2 0 100-4 2 2 0 000 4z' },
  ];

  const footerLinkSx = {
    fontFamily: FONT_SANS_STACK,
    fontSize: 14,
    fontWeight: 400,
    lineHeight: '20px',
    color: CONTACT_MAP_MUTED,
    textDecoration: 'none',
    display: 'block',
    cursor: 'pointer',
    transition: 'color 0.15s',
  };

  return (
    <footer
      className="landing-footer-shell"
      style={{
        background: '#fcfeff',
        borderTop: '1px solid rgba(0, 0, 255, 0.1)',
        paddingTop: 81,
        paddingBottom: 40,
        width: '100%',
        boxSizing: 'border-box',
      }}
    >
      <div className="landing-footer-inner">
        <div className="landing-footer-top">
          {/* Col 1: brand */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0 }}>
            <div style={{ marginBottom: 8 }}>
              <img src={logoImg} alt="Kincha Dental Centre" style={{ height: 56, width: 'auto', display: 'block' }} />
            </div>
            <div style={{
              marginTop: 8,
              marginBottom: 24,
              maxWidth: 280,
              fontFamily: FONT_SANS_STACK,
              fontSize: 14,
              fontWeight: 400,
              lineHeight: '22.75px',
              color: CONTACT_MAP_MUTED,
            }}
            >
              Delivering clinical excellence and compassionate care to families for over 25 years.
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              {socials.map((s) => (
                <a
                  key={s.label}
                  href="#"
                  aria-label={s.label}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 9999,
                    background: 'rgba(101, 106, 106, 0.1)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    lineHeight: 0,
                    textDecoration: 'none',
                    transition: 'background 0.15s',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(101, 106, 106, 0.18)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(101, 106, 106, 0.1)'; }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                    <path d={s.path} fill={P} />
                  </svg>
                </a>
              ))}
            </div>
          </div>

          {/* Col 2: Quick links */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 16, paddingBottom: 12 }}>
            <div style={{ paddingBottom: 8 }}>
              <span style={{
                fontFamily: FONT_MONO_STACK,
                fontWeight: 700,
                fontSize: 16,
                lineHeight: '24px',
                color: FOOTER_INK,
              }}
              >
                Quick Links
              </span>
            </div>
            {quickLinks.map((label) => (
              <a
                key={label}
                href="#"
                style={footerLinkSx}
                onMouseEnter={(e) => { e.currentTarget.style.color = FOOTER_INK; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = CONTACT_MAP_MUTED; }}
              >
                {label}
              </a>
            ))}
          </div>

          {/* Col 3: Services */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 16, paddingBottom: 12 }}>
            <div style={{ paddingBottom: 8 }}>
              <span style={{
                fontFamily: FONT_MONO_STACK,
                fontWeight: 700,
                fontSize: 16,
                lineHeight: '24px',
                color: FOOTER_INK,
              }}
              >
                Services
              </span>
            </div>
            {services.map((label) => (
              <a
                key={label}
                href="#"
                style={footerLinkSx}
                onMouseEnter={(e) => { e.currentTarget.style.color = FOOTER_INK; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = CONTACT_MAP_MUTED; }}
              >
                {label}
              </a>
            ))}
          </div>

          {/* Col 4: Contact */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 16 }}>
            <div style={{ paddingBottom: 8 }}>
              <span style={{
                fontFamily: FONT_MONO_STACK,
                fontWeight: 700,
                fontSize: 16,
                lineHeight: '24px',
                color: FOOTER_INK,
              }}
              >
                Contact Info
              </span>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', width: '100%' }}>
              <div style={{ paddingTop: 4, flexShrink: 0 }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M12 21s-8-5.33-8-11a8 8 0 1116 0c0 5.67-8 11-8 11z" stroke={P} strokeWidth="1.5" strokeLinejoin="round" />
                  <circle cx="12" cy="10" r="3" stroke={P} strokeWidth="1.5" />
                </svg>
              </div>
              <span style={{ ...footerLinkSx, cursor: 'default', maxWidth: 260 }}>
                Kincha Dental Centre, Jayanagar, Bangalore
              </span>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  stroke={P}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M22 16.92v3a2 2 0 01-2.18 2 19.8 19.8 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.8 19.8 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.362 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.915.583 2.81.699A2 2 0 0122 16.92z"
                />
              </svg>
              <a href="tel:+918040005000" style={footerLinkSx} onMouseEnter={(e) => { e.currentTarget.style.color = FOOTER_INK; }} onMouseLeave={(e) => { e.currentTarget.style.color = CONTACT_MAP_MUTED; }}>+91 80 4000 5000</a>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2" stroke={P} strokeWidth="1.5" />
                <path d="M3 7l9 7 9-7" stroke={P} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <a href="mailto:hello@kdcentre.com" style={footerLinkSx} onMouseEnter={(e) => { e.currentTarget.style.color = FOOTER_INK; }} onMouseLeave={(e) => { e.currentTarget.style.color = CONTACT_MAP_MUTED; }}>hello@kdcentre.com</a>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', paddingTop: 8 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke={P} strokeWidth="1.5" />
                <path d="M12 7v6l4 2" stroke={P} strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <div style={{ fontFamily: FONT_SANS_STACK, fontSize: 14, lineHeight: '20px', color: CONTACT_MAP_MUTED }}>
                <p style={{ margin: 0 }}>Mon - Fri: 8:00 AM - 6:00 PM</p>
                <p style={{ margin: 0 }}>Sat: 9:00 AM - 2:00 PM</p>
              </div>
            </div>
          </div>
        </div>

        <div className="landing-footer-legal-wrap">
          <p style={{
            margin: 0,
            fontFamily: FONT_MONO_STACK,
            fontWeight: 400,
            fontSize: 12,
            lineHeight: '16px',
            color: FOOTER_INK,
          }}
          >
            &copy; {new Date().getFullYear()} Kincha Dental Centre. All rights reserved.
          </p>
          <nav style={{
            display: 'flex',
            alignItems: 'center',
            gap: 24,
            flexWrap: 'wrap',
          }}
          >
            <a href="#" style={{
              fontFamily: FONT_MONO_STACK,
              fontWeight: 400,
              fontSize: 12,
              lineHeight: '16px',
              color: FOOTER_INK,
              textDecoration: 'none',
            }}
              onMouseEnter={(e) => { e.currentTarget.style.textDecoration = 'underline'; }}
              onMouseLeave={(e) => { e.currentTarget.style.textDecoration = 'none'; }}
            >
              Privacy Policy
            </a>
            <a href="#" style={{
              fontFamily: FONT_MONO_STACK,
              fontWeight: 400,
              fontSize: 12,
              lineHeight: '16px',
              color: FOOTER_INK,
              textDecoration: 'none',
            }}
              onMouseEnter={(e) => { e.currentTarget.style.textDecoration = 'underline'; }}
              onMouseLeave={(e) => { e.currentTarget.style.textDecoration = 'none'; }}
            >
              Terms of Service
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}

/* ΓöÇΓöÇΓöÇ Root ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */
const LandingPage = () => {
  const navigate = useNavigate();
  const goLogin = () => navigate('/login');

  return (
    <div style={{ fontFamily: FONT_SANS_STACK, background: BG, overflowX: 'hidden' }}>
      <Navbar onLoginClick={goLogin} />
      <HeroSection onLoginClick={goLogin} />
      <ExpertTreatmentsSection />
      <TrustStatisticsStrip />
      <PediatricSection onLoginClick={goLogin} />
      <ImplantsSection />
      <ComplexitySection />
      <TimelineSection onLoginClick={goLogin} />
      <TestimonialSection />
      <FullImageSection />
      <ContactSection onLoginClick={goLogin} />
      <Footer />
    </div>
  );
};

export default LandingPage;
export { Navbar };