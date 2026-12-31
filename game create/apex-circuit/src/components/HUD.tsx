import React from 'react';
import { InputState } from '../game/physics';

export interface HudProps {
  speedKmh: number;
  lap: number;
  totalLaps: number;
  position: number;
  totalRacers: number;
  boost: number;
  muted: boolean;
  isRacing: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRespawn: () => void;
  onTouchInput: (key: keyof InputState, active: boolean) => void;
}

function formatOrdinal(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export const HUD: React.FC<HudProps> = ({
  speedKmh,
  lap,
  totalLaps,
  position,
  totalRacers,
  boost,
  muted,
  isRacing,
  onToggleMute,
  onPause,
  onRespawn,
  onTouchInput,
}) => {
  const bindHold = (key: keyof InputState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onTouchInput(key, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onTouchInput(key, false);
    },
    onPointerCancel: () => onTouchInput(key, false),
    onPointerLeave: () => onTouchInput(key, false),
  });

  return (
    <div className="hud-layer">
      {/* Top Bar */}
      <div className="hud-top">
        <div className="hud-group">
          <div className="hud-pill">
            <span className="hud-label">POS</span>
            <span className="hud-val">
              {formatOrdinal(position)} <small>/ {totalRacers}</small>
            </span>
          </div>
          <div className="hud-pill">
            <span className="hud-label">LAP</span>
            <span className="hud-val">
              {Math.max(1, Math.min(totalLaps, lap))}/{totalLaps}
            </span>
          </div>
        </div>

        <div className="hud-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={onRespawn}
            title="Respawn (R)"
            aria-label="Respawn car"
          >
            ↺
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleMute}
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          {isRacing && (
            <button
              type="button"
              className="icon-btn"
              onClick={onPause}
              title="Pause (Esc)"
              aria-label="Pause race"
            >
              ⏸
            </button>
          )}
        </div>
      </div>

      {/* Bottom Telemetry */}
      <div className="hud-bottom">
        <div className="telemetry-card">
          <div className="speed-readout">
            <span className="speed-num">{Math.round(speedKmh)}</span>
            <span className="speed-unit">KM/H</span>
          </div>
          <div className="boost-wrap">
            <div className="boost-header">
              <span>NITRO</span>
              <span>{Math.round(boost)}%</span>
            </div>
            <div className="boost-track">
              <div
                className="boost-fill"
                style={{ width: `${Math.max(0, Math.min(100, boost))}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Touch Controls (shown on touch / mobile viewports) */}
      {isRacing && (
        <div className="touch-controls">
          <div className="touch-steer">
            <button
              type="button"
              className="touch-btn touch-btn--steer"
              aria-label="Steer Left"
              {...bindHold('left')}
            >
              ◀
            </button>
            <button
              type="button"
              className="touch-btn touch-btn--steer"
              aria-label="Steer Right"
              {...bindHold('right')}
            >
              ▶
            </button>
          </div>

          <div className="touch-pedals">
            <button
              type="button"
              className="touch-btn touch-btn--boost"
              aria-label="Nitro Boost"
              {...bindHold('boost')}
            >
              NITRO
            </button>
            <button
              type="button"
              className="touch-btn touch-btn--brake"
              aria-label="Brake or Reverse"
              {...bindHold('brake')}
            >
              BRAKE
            </button>
            <button
              type="button"
              className="touch-btn touch-btn--gas"
              aria-label="Accelerate"
              {...bindHold('throttle')}
            >
              GAS
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
