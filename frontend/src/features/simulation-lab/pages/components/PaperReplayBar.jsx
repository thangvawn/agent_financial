import { Pause, Play, RotateCcw, SkipBack, SkipForward, X } from 'lucide-react'
import { formatVnd } from '../../../market-portfolio/pages/formatMoney'

export default function PaperReplayBar({
  totalBars, replayIndex, isPlaying, speed, bar,
  onTogglePlay, onStep, onSeek, onSpeed, onResetCut, onExit,
}) {
  const dateLabel = bar
    ? new Date(typeof bar.time === 'number' ? bar.time * 1000 : bar.time).toLocaleDateString('vi-VN')
    : '—'

  return (
    <div className="pt-replay-bar" role="region" aria-label="Điều khiển Bar Replay">
      <span className="pt-replay-tag">REPLAY</span>
      <button type="button" onClick={onResetCut} title="Cắt về 70% chuỗi nến"><RotateCcw size={13} /> -30%</button>
      <button type="button" onClick={() => onStep(-1)} title="Lùi 1 nến" aria-label="Lùi 1 nến"><SkipBack size={13} /></button>
      <button type="button" className="is-primary" onClick={onTogglePlay} aria-label={isPlaying ? 'Tạm dừng Replay' : 'Chạy Replay'}>
        {isPlaying ? <Pause size={13} /> : <Play size={13} />}
        <span>{isPlaying ? 'Dừng' : 'Chạy'}</span>
      </button>
      <button type="button" onClick={() => onStep(1)} title="Tiến 1 nến" aria-label="Tiến 1 nến"><SkipForward size={13} /></button>
      <button type="button" onClick={onSpeed} title="Tốc độ tua">{speed}x</button>

      <input
        type="range"
        className="pt-replay-slider"
        aria-label="Mốc nến Replay"
        min={20}
        max={Math.max(20, totalBars)}
        value={replayIndex}
        onChange={(e) => onSeek(Number(e.target.value))}
      />

      <span className="pt-replay-stat">
        {dateLabel} · {bar ? `${formatVnd(bar.close)} đ` : '—'} · ({replayIndex}/{totalBars})
      </span>
      <button type="button" aria-label="Thoát Replay" onClick={onExit}><X size={14} /></button>
    </div>
  )
}
