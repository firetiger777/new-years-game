import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Room, TeamId } from './game';

export const TEAM: Record<TeamId, { name: string; main: string; glow: string }> = {
  red: { name: 'Red', main: '#FF4757', glow: 'rgba(255,71,87,0.12)' },
  blue: { name: 'Blue', main: '#1E90FF', glow: 'rgba(30,144,255,0.12)' },
};
const SEATS = ['#8B3DFF', '#FF2DAA', '#00B3A4', '#FF6F3C', '#3D5AFE', '#1E8E4D', '#C42BD6', '#0A7E97', '#B01245', '#C77800', '#D2402B', '#4C8A00'];
export const seat = (room: Room, id: string) => SEATS[Math.max(0, room.order.indexOf(id)) % SEATS.length];
export const nameOf = (room: Room, id?: string | null) => (id && room.players[id]?.name) || 'Someone';

const PATHS = {
  bolt: 'M13 2 4 14h6l-1 8 9-12h-6z',
  crown: 'M3 7l5 4 4-7 4 7 5-4-2 12H5z',
  check: 'M9.5 18 3.5 12l2.2-2.2 3.8 3.8 8.8-8.8L20.5 7z',
  x: 'M6 4l6 6 6-6 2 2-6 6 6 6-2 2-6-6-6 6-2-2 6-6-6-6z',
  left: 'M15 4l2 2-6 6 6 6-2 2-8-8z',
  right: 'M9 4 7 6l6 6-6 6 2 2 8-8z',
};
export function Icon({ name, size = 18, color = 'currentColor' }: { name: keyof typeof PATHS; size?: number; color?: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true"><path d={PATHS[name]} /></svg>;
}

/** Stops a tap from closing the keyboard, which would move the button away before the tap lands. */
const keepKeyboard = (e: { preventDefault: () => void }) => e.preventDefault();

export function Button({ children, onClick, kind = 'green', disabled, small, label, style }: {
  children: ReactNode; onClick: () => void; kind?: 'green' | 'white' | 'gold' | 'midnight' | 'red' | 'blue' | 'ghost' | 'glass';
  disabled?: boolean; small?: boolean; label?: string; style?: CSSProperties;
}) {
  return (
    <button type="button" className={`btn ${kind}${small ? ' small' : ''}`} disabled={disabled} aria-label={label} style={style}
      onMouseDown={keepKeyboard}
      onClick={() => { navigator.vibrate?.(10); onClick(); }}>
      {children}
    </button>
  );
}

export function Avatar({ room, id, me, size = 52, color, badge, tag, dim }: {
  room: Room; id: string; me?: string; size?: number; color?: string; badge?: ReactNode; tag?: string; dim?: boolean;
}) {
  const name = nameOf(room, id);
  const away = !room.presence[id];
  return (
    <div className={`avatar${away || dim ? ' away' : ''}`} style={{ width: size + 22 }}>
      <div className="face" style={{ width: size, height: size, fontSize: size * 0.42, background: color ?? seat(room, id) }}>
        {name[0]?.toUpperCase()}
        {badge && <span className="badge">{badge}</span>}
      </div>
      <span className="who">{name}</span>
      <span className="sub">{tag ?? (id === me ? 'You' : away ? 'Offline' : '\u00a0')}</span>
    </div>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', esc);
    if (!box.current?.contains(document.activeElement)) box.current?.focus();
    return () => removeEventListener('keydown', esc);
  }, []);
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="round" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Pager({ count, index, onChange, state }: {
  count: number; index: number; onChange: (i: number) => void; state: (i: number) => { done?: boolean; bolt?: boolean };
}) {
  return (
    <nav className="pager" aria-label="Questions">
      {Array.from({ length: count }, (_, i) => {
        const s = state(i);
        return (
          <button type="button" key={i} onMouseDown={keepKeyboard} onClick={() => onChange(i)} aria-current={i === index ? 'step' : undefined}
            aria-label={`Question ${i + 1}${s.done ? ', answered' : ''}${s.bolt ? ', Supercharged' : ''}`}
            className={`dot${s.done ? ' done' : ''}${i === index ? ' on' : ''}${s.bolt ? ' bolt' : ''}`}>
            {s.bolt ? <Icon name="bolt" size={15} /> : i + 1}
          </button>
        );
      })}
    </nav>
  );
}

export function Confetti() {
  const colors = ['#FFD23F', '#FF4757', '#1E90FF', '#0FB85A', '#FF2DAA', '#8B3DFF'];
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 60 }, (_, i) => (
        <i key={i} style={{
          left: `${(i * 37) % 100}%`, background: colors[i % colors.length], animationDelay: `${(i % 20) * 0.16}s`,
          animationDuration: `${2.8 + (i % 7) * 0.35}s`, width: 7 + (i % 4) * 2,
        }} />
      ))}
    </div>
  );
}
