import { useEffect, useRef, useState } from "react";
import { FILTERS, POKEMON, snap, fetchCards, loadImg, composeCard } from "./lib";

export default function App() {
  const [screen, setScreen] = useState("home");
  const [photo, setPhoto] = useState(null);
  const [mon, setMon] = useState(null);
  const [card, setCard] = useState(null);
  return (
    <main>
      {screen === "home" && <Home start={() => setScreen("booth")} />}
      {screen === "booth" && <Booth onSnap={(c) => { setPhoto(c); setScreen("pick"); }} />}
      {screen === "pick" && (
        <Pick mon={mon} setMon={setMon} back={() => setScreen("booth")} onCard={(c) => { setCard(c); setScreen("result"); }} />
      )}
      {screen === "result" && <Result photo={photo} card={card} back={() => setScreen("pick")} again={() => setScreen("booth")} />}
    </main>
  );
}

function Home({ start }) {
  return (
    <section className="home">
      <div className="viewfinder">
        <h1>Pokébooth</h1>
        <p>Take a photo. Become the art on a Pokémon card.</p>
      </div>
      <button className="btn big" onClick={start}>Start</button>
    </section>
  );
}

function Booth({ onSnap }) {
  const video = useRef();
  const [f, setF] = useState(FILTERS[0]);
  const [count, setCount] = useState(0);
  const [err, setErr] = useState("");

  useEffect(() => {
    let stream, dead = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user" } })
      .then((s) => {
        if (dead) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        video.current.srcObject = s;
      })
      .catch(() => setErr("Camera is blocked. Allow camera access in your browser, then reload."));
    return () => { dead = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  const shoot = () => {
    let n = 3;
    setCount(n);
    const t = setInterval(() => {
      n--;
      if (n === 0) { clearInterval(t); setCount(0); onSnap(snap(video.current, f)); }
      else setCount(n);
    }, 1000);
  };

  const [tr, tg, tb, ta] = f.tint;
  return (
    <section className="booth">
      <div className="screen">
        <video ref={video} autoPlay playsInline muted style={{ filter: f.css }} />
        <div className="tint" style={{ background: `rgba(${tr},${tg},${tb},${ta})` }} />
        {count > 0 && <div className="count">{count}</div>}
        {err && <p className="err">{err}</p>}
      </div>
      <div className="chips">
        {FILTERS.map((x) => (
          <button key={x.id} className={"chip" + (x.id === f.id ? " on" : "")} onClick={() => setF(x)}>{x.name}</button>
        ))}
      </div>
      <button className="btn big" disabled={!!err || count > 0} onClick={shoot}>Take photo</button>
    </section>
  );
}

function Pick({ mon, setMon, back, onCard }) {
  const [cards, setCards] = useState([]);
  const [state, setState] = useState("idle");

  useEffect(() => {
    if (!mon) return;
    setState("loading");
    fetchCards(mon.name).then((c) => { setCards(c); setState("ok"); }).catch(() => setState("error"));
  }, [mon]);

  if (!mon)
    return (
      <section>
        <h2>Pick a Pokémon</h2>
        <div className="grid mons">
          {POKEMON.map((p) => (
            <button key={p.name} className="mon" onClick={() => setMon(p)}>
              <img src={p.img} alt="" />
              {p.name}
            </button>
          ))}
        </div>
        <button className="btn ghost" onClick={back}>Retake photo</button>
      </section>
    );

  return (
    <section>
      <h2>{mon.name} cards</h2>
      <button className="btn ghost" onClick={() => setMon(null)}>All Pokémon</button>
      {state === "loading" && <p>Loading cards…</p>}
      {state === "error" && <p className="err">Couldn't load cards. Check your connection and pick again.</p>}
      {state === "ok" && cards.length === 0 && <p>No cards found for {mon.name}.</p>}
      <div className="grid cards">
        {cards.map((c) => (
          <button key={c.id} className="cardbtn" onClick={() => onCard(c)}>
            <img src={c.images.small} alt={`${c.name}, ${c.set.name}`} loading="lazy" />
            <span>{c.set.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

const BGS = ["gingham", "dots", "checker", "ice"];

function Result({ photo, card, back, again }) {
  const cv = useRef();
  const [img, setImg] = useState(null);
  const [adj, setAdj] = useState({ dy: 0, dh: 0 });
  const [bg, setBg] = useState("gingham");
  const [msg, setMsg] = useState("");

  useEffect(() => { loadImg(card.images.large).then(setImg).catch(() => setMsg("Couldn't load that card image.")); }, [card]);
  useEffect(() => { if (img) composeCard(cv.current, img, photo, card, adj); }, [img, adj]);

  const blob = () => new Promise((r) => cv.current.toBlob(r, "image/png"));
  const download = async () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(await blob());
    a.download = `${card.name}-pokebooth.png`;
    a.click();
  };
  // pass the promise straight in: Safari requires the write to start inside the tap
  const copy = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob() })]);
      setMsg("Copied to clipboard");
    } catch { setMsg("Copy isn't supported in this browser. Use Download."); }
  };

  return (
    <section className={"result bg-" + bg}>
      <canvas ref={cv} className="final" />
      <div className="sliders">
        <label>Photo position<input type="range" min="-0.05" max="0.05" step="0.002" value={adj.dy} onChange={(e) => setAdj({ ...adj, dy: +e.target.value })} /></label>
        <label>Photo height<input type="range" min="-0.05" max="0.05" step="0.002" value={adj.dh} onChange={(e) => setAdj({ ...adj, dh: +e.target.value })} /></label>
      </div>
      <div className="chips">
        {BGS.map((b) => <button key={b} className={"swatch bg-" + b + (b === bg ? " on" : "")} onClick={() => setBg(b)} aria-label={b} />)}
      </div>
      <div className="row">
        <button className="btn" onClick={download}>Download</button>
        <button className="btn" onClick={copy}>Copy</button>
      </div>
      {msg && <p role="status">{msg}</p>}
      <div className="row">
        <button className="btn ghost" onClick={back}>Pick another card</button>
        <button className="btn ghost" onClick={again}>Retake photo</button>
      </div>
    </section>
  );
}
