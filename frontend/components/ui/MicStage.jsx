import { Loader2, Mic, Square } from 'lucide-react';
import { motion } from 'framer-motion';

/** Big animated microphone with glowing rings. state: idle | requesting | recording | paused | stopped */
export default function MicStage({ state = 'idle', onClick, disabled }) {
  const recording = state === 'recording';
  return (
    <div className={`mic-stage ${recording ? 'active' : 'idle'}`}>
      <span className="mic-ring" />
      <span className="mic-ring" />
      <span className="mic-ring" />
      <motion.button
        type="button"
        className={`mic-btn ${recording ? 'recording' : ''}`}
        onClick={onClick}
        disabled={disabled || state === 'requesting'}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.92 }}
        aria-label={recording ? 'Stop recording' : 'Start recording'}
      >
        {state === 'requesting' ? <Loader2 size={40} className="spin" style={{ animation: 'spin 1s linear infinite' }} /> : recording ? <Square size={34} fill="#fff" /> : <Mic size={42} />}
      </motion.button>
    </div>
  );
}
