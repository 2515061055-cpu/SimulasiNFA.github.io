/* ===== JavaScript: model ε-NFA, konversi, dan login ===== */
const NAME = [
  "Halaman login",
  "Username dicek (ε ke form password)",
  "Form password, coba 1",
  "Form password, coba 2",
  "Form password, coba 3",
  "Menunggu kode OTP",
  "OTP diterima (ε ke sesi)",
  "Login berhasil",
  "Akun terkunci",
];
const SYM = ["u", "p", "s", "o"],
  F = [7],
  N = NAME.length;
// transisi ε-NFA: kunci = nomor state + simbol, 'e' berarti ε
const D = {
  "0u": [1],
  "1e": [2],
  "2p": [5],
  "2s": [3],
  "3p": [5],
  "3s": [4],
  "4p": [5],
  "4s": [8],
  "5o": [6],
  "6e": [7],
};
// data akun uji dan kode OTP
const DB = new Map([
  ["budi", { pw: "rahasia" }],
  ["siti", { pw: "sandi123" }],
]);
const OTP = "123456";
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const uniq = (a) => [...new Set(a)].sort((x, y) => x - y);
const fmt = (a) =>
  a.length ? "{" + a.map((q) => "q" + q).join(", ") + "}" : "∅";
const same = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);

const ECLOSE = (q) => {
  const seen = [q],
    st = [q];
  while (st.length) {
    const x = st.pop();
    (D[x + "e"] || []).forEach((y) => {
      if (!seen.includes(y)) {
        seen.push(y);
        st.push(y);
      }
    });
  }
  return uniq(seen);
};
const clo = (S) => uniq(S.flatMap(ECLOSE)); // ECLOSE untuk himpunan
const move = (S, a) => uniq(S.flatMap((q) => D[q + a] || [])); // δ(S,a) tanpa closure
const stepE = (S, a) => clo(move(S, a)); // langkah ε-NFA: ECLOSE(δ(S,a))
const DP = Array.from({ length: N }, (_, q) =>
  SYM.map((a) => clo(move(ECLOSE(q), a))),
); // δ′
const Fp = [...Array(N).keys()].filter((q) =>
  ECLOSE(q).some((x) => F.includes(x)),
); // F′
const EPSE = Object.entries(D).flatMap(([k, ts]) =>
  ts.map((t) => [+k[0], t, k[1] === "e" ? "ε" : k[1], k[1] === "e"]),
);
const NFAE = DP.flatMap((row, q) =>
  row.flatMap((ts, i) => ts.map((t) => [q, t, SYM[i], false])),
);
const POS = [
  [60, 150],
  [170, 150],
  [290, 80],
  [290, 230],
  [420, 230],
  [430, 90],
  [550, 90],
  [670, 90],
  [560, 230],
];

const graph = (E, hi, fin) => {
  let s =
    '<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="#5d6b78"/></marker></defs>';
  s +=
    '<line x1="6" y1="150" x2="36" y2="150" class="ed" marker-end="url(#ar)"/>';
  E.forEach(([a, b, l, e]) => {
    const [x1, y1] = POS[a],
      [x2, y2] = POS[b],
      L = Math.hypot(x2 - x1, y2 - y1);
    const ux = (x2 - x1) / L,
      uy = (y2 - y1) / L;
    const sx = x1 + ux * 20,
      sy = y1 + uy * 20,
      ex = x2 - ux * 27,
      ey = y2 - uy * 27;
    s += `<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" class="ed${e ? " eps" : ""}" marker-end="url(#ar)"/>`;
    s += `<text x="${(sx + ex) / 2 + uy * 12}" y="${(sy + ey) / 2 - ux * 12}" class="el">${l}</text>`;
  });
  POS.forEach(([x, y], q) => {
    if (fin.includes(q))
      s += `<circle cx="${x}" cy="${y}" r="27" class="fin"/>`;
    s += `<circle cx="${x}" cy="${y}" r="20" class="nd${hi.includes(q) ? " on" : ""}"/><text x="${x}" y="${y + 5}" class="nt">q${q}</text>`;
  });
  return s;
};

let steps = [],
  mode = "eps"; // steps: {ui, sym, val?, why?}; sym null berarti tidak ada transisi
const curUser = () => (steps[0] && steps[0].val) || "";
const chips = (a) =>
  a.length
    ? a.map((q) => `<span class="chip"><b>q${q}</b> ${NAME[q]}</span>`).join("")
    : '<span class="muted">∅ tidak ada state, mesin berhenti</span>';

// jalankan kedua mesin pada daftar langkah, hasilkan jejak per langkah
const replay = (list) => {
  let S = ECLOSE(0),
    P = [0];
  const rows = [{ ui: "awal", sym: "", S, P }];
  for (const st of list) {
    if (st.sym) {
      S = stepE(S, st.sym);
      P = uniq(P.flatMap((q) => DP[q][SYM.indexOf(st.sym)]));
    } else {
      S = [];
      P = [];
    }
    rows.push({ ui: st.ui, sym: st.sym || "∅", S, P });
  }
  return rows;
};

// tahap form ditentukan oleh state aktif ε-NFA
const phaseOf = (S) => {
  if (!S.length || S.includes(7) || (S.length === 1 && S[0] === 8))
    return "end";
  if (S.includes(5)) return "otp";
  if (S.some((q) => q > 1 && q < 5)) return "pass";
  return "user";
};

const formHTML = (ph) => {
  const u = esc(curUser());
  if (ph === "user")
    return '<label>Username<input name="v" autocomplete="username" autofocus required></label><button class="pri">Lanjut</button>';
  if (ph === "pass")
    return `<p class="muted">Username <b>${u}</b> terdaftar.</p><label>Password<input type="password" name="v" autocomplete="current-password" autofocus required></label><button class="pri">Masuk</button>`;
  if (ph === "otp")
    return '<p class="muted">Password benar. Masukkan kode OTP yang dikirim ke ponsel (demo: 123456).</p><label>Kode OTP<input name="v" inputmode="numeric" autocomplete="one-time-code" autofocus required></label><button class="pri">Verifikasi</button>';
  return "";
};

function render() {
  const rows = replay(steps),
    last = rows[rows.length - 1],
    S = last.S,
    P = last.P;
  const acc = S.some((q) => F.includes(q)),
    accN = P.some((q) => Fp.includes(q));
  const why = steps.length ? steps[steps.length - 1].why : "";
  let cls = "wait",
    msg = "Masukkan username untuk memulai.";
  if (!steps.length) {
    /* belum ada input */
  } else if (!S.length) {
    cls = "bad";
    msg = "❌ Login gagal. " + (why || "Tidak ada transisi untuk input ini.");
  } else if (acc) {
    cls = "ok";
    msg = "✅ Login berhasil. Selamat datang, " + curUser() + ".";
  } else if (S.length === 1 && S[0] === 8) {
    cls = "bad";
    msg = "🔒 Akun terkunci setelah tiga kali password salah.";
  } else if (S.includes(5)) msg = "Password benar. Menunggu kode OTP.";
  else if (S.includes(4)) msg = "Password salah. Sisa 1 percobaan.";
  else if (S.includes(3)) msg = "Password salah. Sisa 2 percobaan.";
  else
    msg = "Username terdaftar. Form password muncul otomatis lewat transisi ε.";
  $("status").className = "status " + cls;
  $("status").textContent = msg;
  $("form").innerHTML = formHTML(phaseOf(S));
  $("cur").innerHTML = chips(S);
  $("cons").textContent =
    `ε-NFA ${acc ? "menerima" : "menolak"}, NFA tanpa ε ${accN ? "menerima" : "menolak"}: ${acc === accN ? "sama." : "BERBEDA!"}`;
  $("g").innerHTML = mode === "eps" ? graph(EPSE, S, F) : graph(NFAE, P, Fp);
  $("trace").innerHTML =
    "<tr><th>Langkah</th><th>Input</th><th>Simbol</th><th>ε-NFA</th><th>NFA tanpa ε</th><th>Sama</th></tr>" +
    rows
      .map(
        (r, i) =>
          `<tr><td>${i}</td><td>${esc(r.ui)}</td><td>${r.sym || "—"}</td><td class="mono">${fmt(r.S)}</td><td class="mono">${fmt(r.P)}</td><td>${same(r.S, r.P) ? "✔" : "✘"}</td></tr>`,
      )
      .join("");
}

/* ===== event ===== */
$("form").onsubmit = (e) => {
  e.preventDefault();
  const v = String(new FormData(e.target).get("v") || "").trim();
  if (!v) return;
  const ph = phaseOf(replay(steps).at(-1).S);
  if (ph === "user") {
    const name = v.toLowerCase();
    steps.push(
      DB.has(name)
        ? { ui: "username: " + name, val: name, sym: "u" }
        : {
            ui: "username: " + name,
            sym: null,
            why: "Username tidak terdaftar, login ditolak.",
          },
    );
  } else if (ph === "pass") {
    const ok = v === DB.get(curUser()).pw;
    steps.push({
      ui: "password " + (ok ? "benar" : "salah"),
      sym: ok ? "p" : "s",
    });
  } else if (ph === "otp") {
    const ok = v === OTP;
    steps.push(
      ok
        ? { ui: "kode OTP benar", sym: "o" }
        : {
            ui: "kode OTP salah",
            sym: null,
            why: "Kode OTP salah, login ditolak.",
          },
    );
  }
  render();
};
$("reset").onclick = () => {
  steps = [];
  render();
};
$("run").onclick = () => {
  const w = $("txt")
    .value.toLowerCase()
    .replace(/[^upso]/g, "");
  const last = replay([...w].map((c) => ({ ui: "simbol " + c, sym: c }))).at(
    -1,
  );
  const ok = last.S.some((q) => F.includes(q)),
    okN = last.P.some((q) => Fp.includes(q));
  $("strres").textContent =
    `String “${w || "kosong"}”: ε-NFA ${ok ? "menerima" : "menolak"}, NFA tanpa ε ${okN ? "menerima" : "menolak"}${ok === okN ? ", hasilnya sama." : ", hasilnya BERBEDA!"}`;
};
$("txt").onkeydown = (e) => {
  if (e.key === "Enter") $("run").click();
};
const setMode = (m) => {
  mode = m;
  $("mEps").classList.toggle("on", m === "eps");
  $("mNfa").classList.toggle("on", m === "nfa");
  render();
};
$("mEps").onclick = () => setMode("eps");
$("mNfa").onclick = () => setMode("nfa");

/* ===== tabel statis ===== */
$("legend").innerHTML = NAME.map(
  (n, q) =>
    `<span class="chip"><b>q${q}</b> ${n}${F.includes(q) ? " (final)" : ""}</span>`,
).join("");
$("ec").innerHTML =
  "<tr><th>State</th><th>Keterangan</th><th>ECLOSE(q)</th></tr>" +
  NAME.map(
    (n, q) =>
      `<tr><td>q${q}</td><td style="text-align:left">${n}</td><td class="mono">${fmt(ECLOSE(q))}</td></tr>`,
  ).join("");
$("cv").innerHTML =
  "<tr><th>q</th>" +
  SYM.map((a) => `<th>δ′(q, ${a})</th>`).join("") +
  "<th>Final di NFA?</th></tr>" +
  DP.map(
    (row, q) =>
      `<tr><td>q${q}</td>${row.map((ts) => `<td class="mono">${fmt(ts)}</td>`).join("")}<td>${Fp.includes(q) ? "ya" : ""}</td></tr>`,
  ).join("");
const der = [];
for (let q = 0; q < N; q++)
  SYM.forEach((a, i) => {
    const C = ECLOSE(q),
      M = uniq(C.flatMap((p) => D[p + a] || []));
    if (M.length)
      der.push(
        `δ′(q${q}, ${a}) = ECLOSE(δ(${fmt(C)}, ${a})) = ECLOSE(${fmt(M)}) = ${fmt(DP[q][i])}`,
      );
  });
$("der").innerHTML = der.join("<br>");
$("fp").textContent = `F = ${fmt(F)};   F′ = ${fmt(Fp)}`;

render();
