import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Brain, Check, ChevronDown, Flame, Globe, Headphones, Mic, Quote, Sparkles, Star, Swords, Target, Trophy, Users, Zap, Briefcase, BarChart3 } from 'lucide-react';
import Logo from '../components/ui/Logo';
import ThemeToggle from '../components/ui/ThemeToggle';
import GlassCard from '../components/ui/GlassCard';
import CircularProgress from '../components/ui/CircularProgress';
import { useAuth } from '../context/AuthContext';

const features = [
  { icon: Mic, title: 'One-Minute Spotlight', text: 'Pick a topic, speak for 60 seconds and get instant feedback on your delivery.' },
  { icon: Users, title: 'Speak Together', text: 'Join friendly group rooms and practise real conversations with learners worldwide.' },
  { icon: Swords, title: 'Debate Arena', text: 'Argue FOR or AGAINST trending topics and let the AI judge your reasoning.' },
  { icon: Briefcase, title: 'AI Interview Arena', text: 'Rehearse HR and technical interviews with realistic questions and a score report.' },
  { icon: BarChart3, title: 'Deep AI Analysis', text: 'Fluency, grammar, pronunciation, vocabulary, pace and filler words in one view.' },
  { icon: Flame, title: 'Streaks & XP', text: 'Duolingo-style gamification keeps you consistent, motivated and celebrating wins.' },
  { icon: Trophy, title: 'Leaderboards', text: 'Climb global, weekly and friends rankings and earn achievement badges.' },
  { icon: Headphones, title: 'Playback & Retake', text: 'Listen to yourself, spot mistakes and retake until you are proud of it.' },
];

const steps = [
  { title: 'Choose a challenge', text: 'Pick a topic, join a room, enter a debate or start a mock interview.' },
  { title: 'Speak with confidence', text: 'Record your voice right in the browser. No downloads, no pressure.' },
  { title: 'Get AI feedback', text: 'See scores, mistakes and smarter sentence suggestions in seconds.' },
  { title: 'Grow every day', text: 'Track streaks, earn XP and watch your fluency climb week by week.' },
];

const testimonials = [
  { name: 'Ananya R.', role: 'Engineering student', text: 'I used to freeze in interviews. After two weeks of Spotlight sessions I speak without panicking.' },
  { name: 'Carlos M.', role: 'Product designer', text: 'The group rooms feel like Discord for English practice. I actually look forward to practising now.' },
  { name: 'Mei L.', role: 'Marketing associate', text: 'The filler-word tracking changed everything. My presentations are so much cleaner.' },
];

const faqs = [
  { q: 'Is Fluento free to use?', a: 'Yes. The Free plan includes daily Spotlight sessions, basic analysis and the leaderboard. Pro unlocks unlimited sessions and deeper insights.' },
  { q: 'Do I need to install anything?', a: 'No. Fluento runs in your browser and uses your microphone only when you press record.' },
  { q: 'Is my voice recording private?', a: 'Your recordings are stored privately and only you can play, analyse or delete them. Deleting a recording also removes its audio file.' },
  { q: 'Which levels is it for?', a: 'Beginners to advanced speakers. Topics and feedback adapt to your speaking level.' },
  { q: 'Can I practise with friends?', a: 'Yes. Create a room, share the invite link and practise together in group discussions and debates.' },
];

const plans = [
  { name: 'Free', price: '$0', note: 'Forever free', perks: ['1 Spotlight session per day', 'Basic AI analysis', 'Join public group rooms', 'Global leaderboard'], cta: 'Start for free' },
  { name: 'Pro', price: '$9', note: 'per month', pop: true, perks: ['Unlimited Spotlight sessions', 'Detailed AI analysis & comparisons', 'Debate Arena & AI Interview Arena', 'Private rooms & priority AI judge', 'Streak freeze & exclusive badges'], cta: 'Go Pro' },
];

const fadeUp = { hidden: { opacity: 0, y: 28 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } } };

export default function Landing() {
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(0);
  const cta = isAuthenticated ? '/app' : '/signup';

  return (
    <div>
      <header className="pub-nav">
        <Logo />
        <nav className="pub-links" aria-label="Sections">
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="#ai">AI Coach</a>
          <a href="#pricing">Pricing</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className="row">
          <ThemeToggle />
          {isAuthenticated ? (
            <Link to="/app" className="btn btn-primary btn-sm">Open app</Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-sm hide-sm">Log in</Link>
              <Link to="/signup" className="btn btn-primary btn-sm">Get started</Link>
            </>
          )}
        </div>
      </header>

      <section className="section hero" id="top">
        <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.12 } } }}>
          <motion.span variants={fadeUp} className="badge"><Sparkles size={14} /> Your personal AI speaking coach</motion.span>
          <motion.h1 variants={fadeUp} style={{ marginTop: '1rem' }}>
            Speak English. <span className="grad-text">Build Confidence.</span> Shine Everywhere.
          </motion.h1>
          <motion.p variants={fadeUp} className="lead">Practice, connect and improve your English with your personal AI speaking coach.</motion.p>
          <motion.div variants={fadeUp} className="row wrap">
            <Link to={cta} className="btn btn-primary btn-lg">Get Started <ArrowRight size={18} /></Link>
            <a href="#features" className="btn btn-lg">Explore Features</a>
          </motion.div>
          <motion.p variants={fadeUp} className="small muted mt-2">Speak More. Fear Less. Grow Together.</motion.p>
        </motion.div>

        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.2 }} style={{ position: 'relative' }}>
          <div className="glass hero-card">
            <div className="mic-stage idle">
              <span className="mic-ring" /><span className="mic-ring" /><span className="mic-ring" />
              <div className="mic-btn" aria-hidden="true"><Mic size={42} /></div>
            </div>
            <div className="hero-waves" aria-hidden="true">
              {Array.from({ length: 28 }).map((_, i) => (
                <i key={i} style={{ animationDelay: `${(i % 9) * 0.11}s`, animationDuration: `${0.9 + (i % 5) * 0.18}s` }} />
              ))}
            </div>
            <div className="row between" style={{ width: '100%' }}>
              <div><div className="xs muted">Today&apos;s topic</div><div className="bold small">Describe your dream job</div></div>
              <span className="badge success">00:42 left</span>
            </div>
          </div>
          <motion.div className="floating-chip glass" style={{ top: -14, right: 8, padding: '.55rem .9rem' }} animate={{ y: [0, -10, 0] }} transition={{ duration: 4, repeat: Infinity }}>
            <Flame size={16} color="#ff8a3c" /> 12 day streak
          </motion.div>
          <motion.div className="floating-chip glass" style={{ bottom: 18, left: -6, padding: '.55rem .9rem' }} animate={{ y: [0, 10, 0] }} transition={{ duration: 5, repeat: Infinity }}>
            <Star size={16} color="#f5b301" /> Fluency 86
          </motion.div>
        </motion.div>
      </section>

      <section className="section" id="how">
        <div className="section-head">
          <span className="badge">How Fluento works</span>
          <h2>From nervous to <span className="grad-text">natural</span> in four steps</h2>
          <p className="muted">A simple loop designed to make speaking a daily habit.</p>
        </div>
        <div className="grid g-auto" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))' }}>
          {steps.map((s, i) => (
            <GlassCard key={s.title} hover delay={i * 0.08}>
              <div className="step-num">{i + 1}</div>
              <h3 style={{ fontSize: '1.15rem', marginBottom: '.5rem' }}>{s.title}</h3>
              <p className="muted small">{s.text}</p>
            </GlassCard>
          ))}
        </div>
      </section>

      <section className="section" id="features">
        <div className="section-head">
          <span className="badge"><Zap size={14} /> Features</span>
          <h2>Everything you need to <span className="grad-text">speak fearlessly</span></h2>
          <p className="muted">Solo practice, social learning and AI coaching in one beautiful place.</p>
        </div>
        <div className="grid g-auto">
          {features.map((f, i) => (
            <GlassCard key={f.title} hover delay={(i % 4) * 0.07}>
              <div className="icon-bubble" style={{ marginBottom: '1rem' }}><f.icon size={22} /></div>
              <h3 style={{ fontSize: '1.05rem', marginBottom: '.4rem' }}>{f.title}</h3>
              <p className="muted small">{f.text}</p>
            </GlassCard>
          ))}
        </div>
      </section>

      <section className="section" id="ai">
        <div className="grid g-2" style={{ alignItems: 'center', gap: '2.5rem' }}>
          <div>
            <span className="badge"><Brain size={14} /> AI-powered learning</span>
            <h2 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.7rem)', margin: '1rem 0' }}>A coach that listens to <span className="grad-text">every word</span></h2>
            <p className="muted" style={{ marginBottom: '1.2rem' }}>Fluento breaks down each recording into clear, friendly feedback so you always know what to practise next.</p>
            <ul className="price-list">
              {['Fluency, grammar, pronunciation and vocabulary scores', 'Speaking pace and filler-word detection', 'Smarter sentence rewrites with before/after', 'Personal improvement plan every week'].map((p) => (
                <li key={p}><Check size={18} /> {p}</li>
              ))}
            </ul>
            <p className="xs muted">Preview shown with sample data.</p>
          </div>
          <GlassCard>
            <div className="card-title"><Target size={18} /> Sample analysis</div>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '1rem' }}>
              <CircularProgress value={82} size={100} stroke={9} label="Fluency" />
              <CircularProgress value={76} size={100} stroke={9} label="Grammar" />
              <CircularProgress value={88} size={100} stroke={9} label="Pronun." />
            </div>
            <div className="demo-note mt-2"><Globe size={16} /> <div>Your real scores appear after you record a session.</div></div>
          </GlassCard>
        </div>
      </section>

      <section className="section" id="testimonials">
        <div className="section-head">
          <span className="badge"><Star size={14} /> Loved by learners</span>
          <h2>Real confidence, <span className="grad-text">real progress</span></h2>
        </div>
        <div className="grid g-auto-lg">
          {testimonials.map((t, i) => (
            <GlassCard key={t.name} hover delay={i * 0.08}>
              <Quote size={26} color="var(--primary)" />
              <p style={{ margin: '.8rem 0 1.2rem' }}>{t.text}</p>
              <div className="row">
                <span className="avatar">{t.name[0]}</span>
                <div><div className="bold small">{t.name}</div><div className="xs muted">{t.role}</div></div>
              </div>
            </GlassCard>
          ))}
        </div>
        <p className="xs muted center mt-2">Testimonials shown are illustrative examples for this demo.</p>
      </section>

      <section className="section" id="pricing">
        <div className="section-head">
          <span className="badge">Pricing</span>
          <h2>Simple plans that <span className="grad-text">grow with you</span></h2>
        </div>
        <div className="grid g-2" style={{ maxWidth: 860, margin: '0 auto' }}>
          {plans.map((p, i) => (
            <GlassCard key={p.name} className={p.pop ? 'pop' : ''} delay={i * 0.1}>
              {p.pop && <span className="badge" style={{ marginBottom: '.8rem' }}><Sparkles size={12} /> Most popular</span>}
              <h3>{p.name}</h3>
              <div className="row" style={{ alignItems: 'baseline', gap: '.4rem', marginTop: '.6rem' }}><span className="price">{p.price}</span><span className="muted small">{p.note}</span></div>
              <ul className="price-list">{p.perks.map((x) => <li key={x}><Check size={18} /> {x}</li>)}</ul>
              <Link to={cta} className={`btn btn-block ${p.pop ? 'btn-primary' : ''}`}>{p.cta}</Link>
            </GlassCard>
          ))}
        </div>
        <p className="xs muted center mt-2">Demo pricing - no payments are processed.</p>
      </section>

      <section className="section" id="faq" style={{ maxWidth: 820 }}>
        <div className="section-head">
          <span className="badge">FAQ</span>
          <h2>Questions? <span className="grad-text">Answered.</span></h2>
        </div>
        <div className="col">
          {faqs.map((f, i) => (
            <GlassCard key={f.q} tight className="faq-item">
              <button type="button" className="faq-q" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
                {f.q}
                <motion.span animate={{ rotate: open === i ? 180 : 0 }}><ChevronDown size={20} /></motion.span>
              </button>
              <AnimatePresence initial={false}>
                {open === i && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}>
                    <p className="muted small" style={{ paddingTop: '.8rem' }}>{f.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </GlassCard>
          ))}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <GlassCard className="center" style={{ padding: 'clamp(2rem, 6vw, 4rem)' }}>
          <h2 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.6rem)' }}>Speak More. Fear Less. <span className="grad-text">Grow Together.</span></h2>
          <p className="muted" style={{ margin: '1rem auto 1.6rem', maxWidth: 520 }}>Join Fluento today and turn one minute a day into lifelong confidence.</p>
          <Link to={cta} className="btn btn-primary btn-lg">Start speaking free <ArrowRight size={18} /></Link>
        </GlassCard>
      </section>

      <footer className="footer">
        <div className="footer-grid">
          <div>
            <Logo />
            <p className="muted small" style={{ marginTop: '.8rem', maxWidth: 280 }}>Speak More. Fear Less. Grow Together.</p>
          </div>
          <div><h4>Product</h4><a href="#features">Features</a><a href="#pricing">Pricing</a><a href="#how">How it works</a></div>
          <div><h4>Practice</h4><Link to="/signup">One-Minute Spotlight</Link><Link to="/signup">Group Rooms</Link><Link to="/signup">Debate Arena</Link></div>
          <div><h4>Company</h4><a href="#faq">FAQ</a><Link to="/login">Log in</Link><Link to="/signup">Sign up</Link></div>
        </div>
        <p className="xs muted center" style={{ marginTop: '2.5rem' }}>&copy; {new Date().getFullYear()} Fluento. All rights reserved.</p>
      </footer>
    </div>
  );
}
