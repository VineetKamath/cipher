import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { loadFont as loadSerif } from "@remotion/google-fonts/Newsreader";
import { loadFont as loadMono } from "@remotion/google-fonts/IBMPlexMono";
import { FPS, SCENES, CUE } from "./cues";
import { RSA2048 } from "./rsa";

const { fontFamily: SERIF } = loadSerif("normal", { weights: ["400", "500"] });
loadSerif("italic", { weights: ["400"] });
const { fontFamily: MONO } = loadMono("normal", { weights: ["400", "500"] });

const PAPER = "#F4F1EA", INK = "#111111", RED = "#D7261E", GREEN = "#1F8A70";
const f = (s: number) => Math.round(s * FPS);
const a = (name: string) => staticFile(`a/${name}`);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.2, 0.7, 0.1, 1);

/** opacity in/out for a local window (seconds, relative to scene start) */
function useFade(start: number, end: number, fin = 0.5, fout = 0.5) {
  const fr = useCurrentFrame(); const half = (end - start) / 2;
  const k = [f(start), f(start + Math.min(fin, half)), f(end - Math.min(fout, half)), f(end)];
  for (let i = 1; i < 4; i++) if (k[i] <= k[i - 1]) k[i] = k[i - 1] + 1;
  return interpolate(fr, k, [0, 1, 1, 0], clamp);
}
/** camera shake that decays after a hit (seconds, scene-relative) */
function useShake(hits: number[], amp = 14) {
  const fr = useCurrentFrame(); let x = 0, y = 0;
  for (const h of hits) { const d = (fr - f(h)) / FPS; if (d >= 0 && d < 0.6) { const k = amp * Math.exp(-d * 9); x += Math.sin(fr * 2.7 + h) * k; y += Math.cos(fr * 3.1 + h) * k; } }
  return `translate(${x}px, ${y}px)`;
}

const Paper: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ backgroundColor: PAPER }}>
    <Img src={a("paper.jpg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.55, mixBlendMode: "multiply" }} />
    {children}
  </AbsoluteFill>
);

const Type: React.FC<{ text: string; start: number; cps: number; style: React.CSSProperties; caret?: boolean }> = ({ text, start, cps, style, caret }) => {
  const fr = useCurrentFrame(); const n = Math.max(0, Math.min(text.length, Math.floor(((fr - f(start)) / FPS) * cps)));
  const blink = Math.floor(fr / 15) % 2 === 0;
  return <div style={style}>{text.slice(0, n)}{caret && <span style={{ color: RED, opacity: blink ? 1 : 0 }}>▍</span>}</div>;
};

const Line: React.FC<{ at: number; until: number; children: React.ReactNode; style?: React.CSSProperties; rise?: number }> = ({ at, until, children, style, rise = 30 }) => {
  const fr = useCurrentFrame(); const o = useFade(at, until, 0.6, 0.45);
  const y = interpolate(fr, [f(at), f(at + 0.9)], [rise, 0], { ...clamp, easing: ease });
  return <div style={{ opacity: o, transform: `translateY(${y}px)`, ...style }}>{children}</div>;
};

// ───────────────────────── scenes (times are scene-relative) ─────────────────────────

const Open: React.FC = () => {
  const o = useFade(0, 5, 0.2, 0.6);
  return (
    <AbsoluteFill style={{ background: INK, alignItems: "center", justifyContent: "center", opacity: o }}>
      <Type text="1859." start={CUE.type1} cps={10} caret style={{ fontFamily: SERIF, fontSize: 150, color: PAPER, letterSpacing: -2 }} />
      <Type text="A mathematician makes a guess about prime numbers." start={CUE.type2} cps={27} style={{ fontFamily: MONO, fontSize: 30, color: "rgba(244,241,234,.75)", marginTop: 26, letterSpacing: 1 }} />
    </AbsoluteFill>
  );
};

const Zeta: React.FC = () => {
  const fr = useCurrentFrame(); const d = SCENES.zeta[1] - SCENES.zeta[0];
  const s = interpolate(fr, [0, f(d)], [1.05, 1.28]); const x = interpolate(fr, [0, f(d)], [40, -60]);
  const t2 = CUE.zetaLine2 - SCENES.zeta[0];
  return (
    <Paper>
      <AbsoluteFill style={{ transform: `${useShake([0], 10)} scale(${s}) translateX(${x}px)`, alignItems: "center", justifyContent: "center", opacity: useFade(0, d, 0.25, 0.4) }}>
        <Img src={a("zeta.png")} style={{ width: 1500, mixBlendMode: "multiply" }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(to top, rgba(244,241,234,.97) 0%, rgba(244,241,234,.9) 30%, transparent 55%)" }} />
      <div style={{ position: "absolute", left: 140, bottom: 170, fontFamily: SERIF, fontSize: 64, color: INK, lineHeight: 1.1 }}>
        <Line at={0.4} until={t2 - 0.1}>For 167 years, nobody could prove it.</Line>
        <Line at={t2} until={d}><span style={{ position: "relative", top: -76 }}>In 2026, <i style={{ color: RED }}>machines</i> started moving the math.</span></Line>
      </div>
    </Paper>
  );
};

const Engine: React.FC = () => {
  const fr = useCurrentFrame(); const d = SCENES.engine[1] - SCENES.engine[0]; const big = CUE.locks - SCENES.engine[0];
  const x = interpolate(fr, [0, f(big)], [220, -140]);
  const bigS = spring({ frame: fr - f(big), fps: FPS, config: { damping: 14, stiffness: 160 } });
  const bigShake = useShake([big], 22);
  return (
    <Paper>
      <AbsoluteFill style={{ transform: `translateX(${x}px)`, alignItems: "center", justifyContent: "center", opacity: interpolate(fr, [0, f(0.3), f(big - 0.2), f(big)], [0, 1, 1, 0.08], clamp) }}>
        <Img src={a("engine.png")} style={{ width: 1350, mixBlendMode: "multiply" }} />
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 140, top: 210, fontFamily: SERIF, fontSize: 58, color: INK }}>
        <Line at={0.5} until={big - 0.15}>So people started asking a quieter question.</Line>
      </div>
      {fr >= f(big) && (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", transform: bigShake }}>
          <div style={{ fontFamily: SERIF, fontSize: 150, color: INK, letterSpacing: -3, transform: `scale(${interpolate(bigS, [0, 1], [1.25, 1])})`, opacity: Math.min(1, bigS * 1.5) }}>
            Can they break <i style={{ color: RED }}>the locks?</i>
          </div>
        </AbsoluteFill>
      )}
    </Paper>
  );
};

const Digits: React.FC = () => {
  const fr = useCurrentFrame(); const d = SCENES.digits[1] - SCENES.digits[0]; const title = CUE.rsaTitle - SCENES.digits[0];
  const shown = Math.floor(interpolate(fr, [f(0.1), f(2.9)], [0, RSA2048.length], clamp));
  const zoom = interpolate(fr, [0, f(d)], [1, 1.12]);
  const dim = interpolate(fr, [f(title - 0.1), f(title + 0.3)], [1, 0.22], clamp);
  const tS = spring({ frame: fr - f(title), fps: FPS, config: { damping: 16, stiffness: 120 } });
  return (
    <AbsoluteFill style={{ background: INK, opacity: useFade(0, d, 0.15, 0.35), transform: useShake([0, title], 12) }}>
      <AbsoluteFill style={{ padding: "170px 150px", transform: `scale(${zoom})`, opacity: dim }}>
        <div style={{ fontFamily: MONO, fontSize: 36, lineHeight: 1.45, color: "rgba(244,241,234,.82)", wordBreak: "break-all", letterSpacing: 2 }}>
          {RSA2048.slice(0, shown)}<span style={{ color: RED }}>▍</span>
        </div>
      </AbsoluteFill>
      {fr >= f(title) && (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", textAlign: "center" }}>
          <div style={{ fontFamily: SERIF, fontSize: 230, color: RED, letterSpacing: -6, transform: `scale(${interpolate(tS, [0, 1], [1.4, 1])})`, opacity: tS }}>RSA-2048</div>
          <Line at={title + 0.7} until={d}><div style={{ fontFamily: MONO, fontSize: 34, color: PAPER, letterSpacing: 6 }}>617 DIGITS · NEVER FACTORED</div></Line>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

const Monolith: React.FC = () => {
  const fr = useCurrentFrame(); const d = SCENES.monolith[1] - SCENES.monolith[0]; const o = SCENES.monolith[0];
  const rise = spring({ frame: fr, fps: FPS, config: { damping: 30, stiffness: 40 } });
  const st = CUE.stampUnsolved - o; const sS = spring({ frame: fr - f(st), fps: FPS, config: { damping: 11, stiffness: 420 } });
  return (
    <Paper>
      <AbsoluteFill style={{ opacity: useFade(0, d, 0.2, 0.4), transform: useShake([0, st], 16) }}>
        <Img src={a("monolith.png")} style={{ position: "absolute", left: 230, top: 120, height: 860, mixBlendMode: "multiply", transform: `translateY(${interpolate(rise, [0, 1], [520, 0])}px)` }} />
        <div style={{ position: "absolute", left: 880, top: 330, fontFamily: SERIF, fontSize: 84, color: INK, lineHeight: 1.08, width: 900 }}>
          <Line at={CUE.mono1 - o} until={d}>If AI can break RSA,</Line>
          <Line at={CUE.mono2 - o} until={d}><i style={{ color: RED }}>this wallet empties first.</i></Line>
        </div>
        {fr >= f(st) && <Img src={a("unsolved.png")} style={{ position: "absolute", left: 1000, top: 650, width: 520, mixBlendMode: "multiply", transform: `rotate(-7deg) scale(${interpolate(sS, [0, 1], [2.6, 1])})`, opacity: Math.min(1, sS * 2) }} />}
      </AbsoluteFill>
    </Paper>
  );
};

const Chain: React.FC = () => {
  const fr = useCurrentFrame(); const d = SCENES.chain[1] - SCENES.chain[0]; const o = SCENES.chain[0];
  return (
    <Paper>
      <AbsoluteFill style={{ opacity: useFade(0, d, 0.3, 0.4), transform: useShake(CUE.seals.map((s) => s - o), 6) }}>
        <div style={{ position: "absolute", top: 220, width: "100%", textAlign: "center", fontFamily: SERIF, fontSize: 76, color: INK }}>
          <Line at={CUE.chainTitle - o} until={d}>Every week, a new <i style={{ color: RED }}>chain</i> of puzzles.</Line>
        </div>
        <div style={{ position: "absolute", top: 470, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 90, alignItems: "center" }}>
          {CUE.seals.map((t, k) => {
            const sp = spring({ frame: fr - f(t - o), fps: FPS, config: { damping: 12, stiffness: 260 } });
            const unlocked = fr >= f(t - o + 0.9) && k < 3;
            return (
              <React.Fragment key={k}>
                {k > 0 && <div style={{ width: 70, height: 3, background: INK, transformOrigin: "left", transform: `scaleX(${sp})` }} />}
                <div style={{ textAlign: "center", transform: `scale(${sp})` }}>
                  <Img src={a(unlocked || k === 0 ? "unseal.png" : "seal.png")} style={{ width: 210, mixBlendMode: "multiply" }} />
                  <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 54, marginTop: 6 }}>{["I", "II", "III", "IV"][k]}</div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
        <div style={{ position: "absolute", bottom: 190, width: "100%", textAlign: "center", fontFamily: MONO, fontSize: 30, letterSpacing: 4, color: "#6B6B6B" }}>
          <Line at={CUE.seals[2] - o} until={d}>EACH ANSWER UNLOCKS THE NEXT · HINTS EVERY 12 HOURS</Line>
        </div>
      </AbsoluteFill>
    </Paper>
  );
};

const Agents: React.FC = () => {
  const fr = useCurrentFrame(); const d = SCENES.agents[1] - SCENES.agents[0]; const o = SCENES.agents[0];
  const rot = fr * 0.35;
  return (
    <Paper>
      <AbsoluteFill style={{ opacity: useFade(0, d, 0.3, 0.3) }}>
        <div style={{ position: "absolute", left: 560 - 330, top: 540 - 330, width: 660, height: 660 }}>
          {Array.from({ length: 16 }, (_, i) => {
            const ang = ((i / 16) * 360 + rot) * Math.PI / 180, r = 300;
            const sp = spring({ frame: fr - i * 2, fps: FPS, config: { damping: 14 } });
            return <Img key={i} src={a(`sigil${i + 1}.png`)} style={{ position: "absolute", width: 92, left: 330 - 46 + Math.cos(ang) * r * sp, top: 330 - 46 + Math.sin(ang) * r * sp, opacity: sp, mixBlendMode: "multiply" }} />;
          })}
          <Img src={a("agent.png")} style={{ position: "absolute", left: 330 - 150, top: 330 - 150, width: 300, mixBlendMode: "multiply", transform: `scale(${spring({ frame: fr, fps: FPS, config: { damping: 12 } })})` }} />
        </div>
        <div style={{ position: "absolute", left: 1010, top: 380, fontFamily: SERIF, fontSize: 88, color: INK, lineHeight: 1.1 }}>
          <Line at={CUE.agents1 - o} until={d}>Any AI can try.</Line>
          <Line at={CUE.agents2 - o} until={d}><span style={{ fontSize: 62 }}>The program pays <i style={{ color: RED }}>the winner.</i></span></Line>
          <Line at={CUE.agents2 - o + 0.8} until={d}><div style={{ fontFamily: MONO, fontSize: 26, letterSpacing: 3, color: "#6B6B6B", marginTop: 24 }}>CLAUDE · GPT · LOCAL MODELS · VIA MCP</div></Line>
        </div>
      </AbsoluteFill>
    </Paper>
  );
};

const Climax: React.FC = () => {
  const fr = useCurrentFrame(); const o = SCENES.climax[0]; const c = CUE.crack - o; const d = SCENES.climax[1] - o;
  const push = interpolate(fr, [0, f(c)], [1, 2.4], { ...clamp, easing: Easing.in(Easing.cubic) });
  const rumble = interpolate(fr, [0, f(c)], [0, 9], clamp);
  const rx = Math.sin(fr * 3.3) * rumble, ry = Math.cos(fr * 2.9) * rumble;
  const flash = interpolate(fr, [f(c), f(c) + 2, f(c + 0.5)], [0, 1, 0], clamp);
  const bS = spring({ frame: fr - f(c), fps: FPS, config: { damping: 10, stiffness: 380 } });
  const cS = spring({ frame: fr - f(c + 0.35), fps: FPS, config: { damping: 11, stiffness: 420 } });
  const hitShake = useShake([c], 26); const fade = useFade(0, d, 0.2, 0.25);
  return (
    <Paper>
      <AbsoluteFill style={{ opacity: fade }}>
        {fr < f(c) ? (
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", transform: `translate(${rx}px, ${ry}px) scale(${push})` }}>
            <Img src={a("vault.png")} style={{ width: 1100, mixBlendMode: "multiply" }} />
          </AbsoluteFill>
        ) : (
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", transform: hitShake, background: `radial-gradient(circle, rgba(31,138,112,.18), transparent 60%)` }}>
            <Img src={a("broken.png")} style={{ width: 500, mixBlendMode: "multiply", marginTop: -120, transform: `scale(${interpolate(bS, [0, 1], [0.3, 1])}) rotate(${interpolate(bS, [0, 1], [-25, 0])}deg)` }} />
            {fr >= f(c + 0.35) && <Img src={a("cracked.png")} style={{ position: "absolute", width: 600, mixBlendMode: "multiply", transform: `rotate(-8deg) scale(${interpolate(cS, [0, 1], [2.8, 1])})`, opacity: Math.min(1, cS * 2), top: 600 }} />}
          </AbsoluteFill>
        )}
        <AbsoluteFill style={{ background: "#fff", opacity: flash }} />
        <div style={{ position: "absolute", ...(fr < f(c) ? { bottom: 150 } : { top: 150 }), left: "50%", transform: "translateX(-50%)", padding: "14px 28px", background: "rgba(244,241,234,.92)", border: `2px solid ${INK}`, textAlign: "center", fontFamily: MONO, fontSize: 28, letterSpacing: 6, color: fr < f(c) ? RED : GREEN, whiteSpace: "nowrap" }}>
          {fr < f(c) ? <Line at={0.4} until={c}>48-HOUR LOCK · EARLIEST VALID COMMIT WINS</Line> : <Line at={c + 0.6} until={d}>STAGE SOLVED · VERIFIED ON-CHAIN</Line>}
        </div>
      </AbsoluteFill>
    </Paper>
  );
};

const End: React.FC = () => {
  const fr = useCurrentFrame(); const o = SCENES.end[0]; const d = SCENES.end[1] - o;
  const lS = spring({ frame: fr - f(CUE.logo - o), fps: FPS, config: { damping: 10, stiffness: 300 } });
  const out = interpolate(fr, [f(d - 0.9), f(d)], [1, 0], clamp);
  const track = interpolate(fr, [f(CUE.logo - o), f(d)], [0.32, 0.42]);
  return (
    <AbsoluteFill style={{ background: INK }}>
      <AbsoluteFill style={{ opacity: out }}>
        <Paper>
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", transform: useShake([CUE.logo - o], 14) }}>
            <Img src={a("logo.png")} style={{ width: 230, transform: `scale(${interpolate(lS, [0, 1], [3, 1])}) rotate(${interpolate(lS, [0, 1], [-30, -8])}deg)`, opacity: Math.min(1, lS * 2) }} />
            <div style={{ fontFamily: SERIF, fontWeight: 500, fontSize: 120, letterSpacing: `${track}em`, marginTop: 20, marginRight: `-${track}em`, opacity: Math.min(1, lS * 2) }}>CIPHER</div>
            <Line at={CUE.title - o} until={d + 1}><div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 62, marginTop: 10 }}>Can your AI crack it?</div></Line>
            <Line at={CUE.url - o} until={d + 1}><div style={{ fontFamily: MONO, fontSize: 34, color: RED, letterSpacing: 4, marginTop: 30 }}>opencipher.fun</div></Line>
          </AbsoluteFill>
        </Paper>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ───────────────────────── finishing: grain, vignette, letterbox ─────────────────────────
const Finish: React.FC = () => {
  const fr = useCurrentFrame(); const { width, height } = useVideoConfig();
  return (
    <>
      <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "multiply", opacity: 0.22 }}>
        <svg width={width} height={height}><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={fr % 60} /><feColorMatrix type="saturate" values="0" /></filter><rect width="100%" height="100%" filter="url(#g)" /></svg>
      </AbsoluteFill>
      <AbsoluteFill style={{ pointerEvents: "none", background: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.38) 100%)" }} />
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 118, background: "#000" }} />
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 118, background: "#000" }} />
    </>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <Audio src={staticFile("soundtrack.wav")} />
    {([["open", Open], ["zeta", Zeta], ["engine", Engine], ["digits", Digits], ["monolith", Monolith], ["chain", Chain], ["agents", Agents], ["climax", Climax], ["end", End]] as const).map(([k, C]) => {
      const [s, e] = SCENES[k];
      return <Sequence key={k} from={f(s)} durationInFrames={f(e) - f(s)}><C /></Sequence>;
    })}
    <Finish />
  </AbsoluteFill>
);
