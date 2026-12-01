const inventory = [
  { id: 1, make: "Toyota", model: "Corolla", year: 2022, price: 5200000, stock: "A-12", img: "https://images.unsplash.com/photo-1621007946882-b9b4a4f4f149?w=600&q=80&auto=format&fit=crop" },
  { id: 2, make: "Honda", model: "City", year: 2021, price: 4500000, stock: "B-07", img: "https://images.unsplash.com/photo-1590362891996-f247e7299920?w=600&q=80&auto=format&fit=crop" },
  { id: 3, make: "Suzuki", model: "Alto", year: 2023, price: 2800000, stock: "C-03", img: "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=600&q=80&auto=format&fit=crop" },
  { id: 4, make: "KIA", model: "Sportage", year: 2022, price: 7200000, stock: "D-19", img: "https://images.unsplash.com/photo-1606664515524-ed4f711a733c?w=600&q=80&auto=format&fit=crop" },
];

let leads = [
  { name: "Ahmed K.", source: "Facebook Lead", interest: "Corolla 2022", score: 92, type: "hot", status: "Finance requested" },
  { name: "Sana M.", source: "WhatsApp", interest: "City auto", score: 78, type: "hot", status: "Visit Fri 4pm" },
  { name: "Visitor", source: "Facebook", interest: "General catalog", score: 34, type: "cold", status: "Welcome sent" },
  { name: "Bilal R.", source: "Facebook", interest: "Sportage", score: 88, type: "hot", status: "Documents pending" },
];

let useAi = false;
let aiReady = false;
const API_BASE = window.location.origin;
let activeChatId = 0;
const chats = [
  { id: 0, name: "Ahmed K.", messages: [
    { role: "system", text: "Lead from Facebook ad · 10:42" },
    { role: "bot", text: "Welcome to Demo Motors! Which model are you looking for?" },
    { role: "user", text: "Toyota Corolla 2022 price?" },
    { role: "bot", text: "Corolla 2022 is in stock at PKR 5,200,000. Want monthly installment or book a visit?" },
  ]},
  { id: 1, name: "New lead", messages: [{ role: "system", text: "Simulated thread" }] },
];

const insights = [
  "32% chats mention “final” or documents → auto-tagged potential",
  "Top model this week: Corolla (14 inquiries)",
  "5 leads recovered after 5-min retry rule",
  "Average reply time: 12s (rules) / 8s (AI demo)",
];

const hotKeywords = /final|finance|installment|visit|book|kitni|price|documents|loan|bank|corolla|city|sportage|alto/i;

function fmt(n) {
  return new Intl.NumberFormat("en-PK").format(Math.round(n));
}

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 3200);
}

function switchView(id) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("view--active"));
  document.getElementById(`view-${id}`).classList.add("view--active");
  document.querySelectorAll(".nav-item").forEach((n) => {
    n.classList.toggle("active", n.dataset.view === id);
  });
}

document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => switchView(btn.dataset.view));
});

function renderInsights() {
  document.getElementById("insightList").innerHTML = insights.map((t) => `<li>${t}</li>`).join("");
}

function renderLeads(filter = "all") {
  const rows = leads.filter((l) => filter === "all" || l.type === filter);
  document.getElementById("leadsTable").innerHTML = rows
    .map(
      (l) => `
    <tr>
      <td>${l.name}</td>
      <td>${l.source}</td>
      <td>${l.interest}</td>
      <td>${l.score}</td>
      <td><span class="badge badge--${l.type === "hot" ? "hot" : "cold"}">${l.type === "hot" ? "Potential" : "Casual"}</span> ${l.status}</td>
      <td><button type="button" class="btn btn--ghost btn-sm" data-open-chat="${l.name}">Open chat</button></td>
    </tr>`
    )
    .join("");
  document.querySelectorAll("[data-open-chat]").forEach((b) => {
    b.addEventListener("click", () => {
      switchView("inbox");
      showToast(`Opening conversation: ${b.dataset.openChat}`);
    });
  });
}

document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    renderLeads(btn.dataset.filter);
  });
});

document.getElementById("btnSimLead").addEventListener("click", () => {
  const names = ["Hassan", "Fatima", "Omar"];
  const cars = inventory.map((c) => `${c.make} ${c.model}`);
  const hot = Math.random() > 0.35;
  leads.unshift({
    name: names[Math.floor(Math.random() * names.length)] + " ·",
    source: "Facebook Lead",
    interest: cars[Math.floor(Math.random() * cars.length)],
    score: hot ? 75 + Math.floor(Math.random() * 20) : 20 + Math.floor(Math.random() * 30),
    type: hot ? "hot" : "cold",
    status: hot ? "Auto-welcome sent" : "Catalog only",
  });
  const statTotal = document.getElementById("statTotal");
  const statHot = document.getElementById("statHot");
  statTotal.textContent = String(+statTotal.textContent + 1);
  if (hot) statHot.textContent = String(+statHot.textContent + 1);
  renderLeads(document.querySelector(".filter-btn.active").dataset.filter);
  showToast(hot ? "New potential lead captured & sales notified" : "New casual lead — nurture flow");
});

function findCar(text) {
  const t = text.toLowerCase();
  return inventory.find((c) => t.includes(c.make.toLowerCase()) || t.includes(c.model.toLowerCase()));
}

function buildHistory(chat) {
  let msgs = chat.messages.filter((m) => (m.role === "user" || m.role === "bot") && !m.typing);
  if (msgs.length && msgs[msgs.length - 1].role === "user") {
    msgs = msgs.slice(0, -1);
  }
  return msgs.map((m) => ({ role: m.role, text: m.text }));
}

async function fetchGeminiReply(text, chat) {
  const res = await fetch(`${API_BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: text,
      history: buildHistory(chat),
      inventory: inventory.map(({ id, make, model, year, price, stock }) => ({
        id,
        make,
        model,
        year,
        price,
        stock,
      })),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || res.statusText || "AI request failed");
  return data.reply;
}

function rulesReply(text) {
  const car = findCar(text);
  const isHot = hotKeywords.test(text);
  if (car) {
    let r = `${car.make} ${car.model} ${car.year}: PKR ${fmt(car.price)} (Stock ${car.stock}). `;
    r += isHot ? "Marked as potential lead. Book visit or open finance calculator?" : "Reply VISIT to schedule.";
    return r;
  }
  if (isHot) return "Thank you. A sales advisor will follow up within 5 minutes. Share preferred visit time.";
  return "Welcome! Available: Corolla, City, Alto, Sportage. Ask e.g. 'Honda City price'.";
}

function normalizeAiReply(raw) {
  const isHot = /\[POTENTIAL_LEAD\]/i.test(raw);
  const text = raw.replace(/\s*\[POTENTIAL_LEAD\]\s*$/i, "").trim();
  return { text, isHot };
}

function renderChatList() {
  document.getElementById("chatList").innerHTML = chats
    .map((c, i) => `<li class="${i === activeChatId ? "active" : ""}" data-chat="${i}">${c.name}</li>`)
    .join("");
  document.querySelectorAll("#chatList li").forEach((li) => {
    li.addEventListener("click", () => {
      activeChatId = +li.dataset.chat;
      renderChatList();
      renderMessages();
    });
  });
}

function renderMessages() {
  const area = document.getElementById("messageArea");
  const chat = chats[activeChatId];
  area.innerHTML = chat.messages
    .map((m) => {
      const extra = m.typing ? " msg--typing" : "";
      return `<div class="msg msg--${m.role}${extra}">${m.text}</div>`;
    })
    .join("");
  area.scrollTop = area.scrollHeight;
}

document.getElementById("customerForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("customerInput");
  const text = input.value.trim();
  if (!text) return;
  const chat = chats[activeChatId];
  chat.messages.push({ role: "user", text });
  input.value = "";
  input.disabled = true;
  renderMessages();

  const typing = { role: "bot", text: "…", typing: true };
  chat.messages.push(typing);
  renderMessages();

  let replyText;
  let isHot = hotKeywords.test(text);

  try {
    if (useAi && aiReady) {
      const raw = await fetchGeminiReply(text, chat);
      const norm = normalizeAiReply(raw);
      replyText = norm.text;
      isHot = isHot || norm.isHot;
    } else {
      if (useAi && !aiReady) {
        showToast("AI not ready — add GROQ_API_KEY in .env. See Settings.");
      }
      replyText = rulesReply(text);
    }
  } catch (err) {
    replyText = `(${err.message}) — fallback: ${rulesReply(text)}`;
    showToast("AI error — showed rule-based reply");
  }

  chat.messages = chat.messages.filter((m) => !m.typing);
  chat.messages.push({ role: "bot", text: replyText });
  input.disabled = false;
  renderMessages();
  if (isHot) showToast("Lead scored as potential · dashboard updated");
});

document.getElementById("quickReplies").innerHTML = [
  "Corolla 2022 price?",
  "Monthly installment?",
  "Book visit tomorrow",
  "Islamic financing?",
].map((q) => `<button type="button" data-q="${q}">${q}</button>`).join("");

document.getElementById("quickReplies").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-q]");
  if (!btn) return;
  document.getElementById("customerInput").value = btn.dataset.q;
  document.getElementById("customerForm").requestSubmit();
});

function renderInventory() {
  document.getElementById("inventoryGrid").innerHTML = inventory
    .map(
      (c) => `
    <article class="car-card">
      <img src="${c.img}" alt="${c.make} ${c.model}" loading="lazy" width="600" height="140" />
      <div class="body">
        <h3>${c.make} ${c.model} ${c.year}</h3>
        <p class="car-meta">Stock ${c.stock} · 1 hero image (gallery on request)</p>
        <p class="car-price">PKR ${fmt(c.price)}</p>
      </div>
    </article>`
    )
    .join("");
}

function calcFinance() {
  const price = +document.getElementById("vehiclePrice").value;
  const down = +document.getElementById("downPayment").value;
  const months = +document.getElementById("tenure").value;
  const insPct = +document.getElementById("insurancePct").value / 100;
  const islamic = document.getElementById("bankProfile").value === "islamic";
  const principal = Math.max(price - down, 0);
  const annual = islamic ? 0.165 : 0.18;
  const r = annual / 12;
  const installment = r === 0 ? principal / months : (principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
  const insurance = price * insPct;
  const rounded = Math.round(installment / 500) * 500;
  const dl = document.getElementById("financeResult");
  const dds = dl.querySelectorAll("dd");
  dds[0].textContent = `PKR ${fmt(principal)}`;
  dds[1].textContent = `PKR ${fmt(installment)}`;
  dds[2].textContent = `PKR ${fmt(insurance)}`;
  dds[3].textContent = `PKR ${fmt(rounded)}`;
}

document.getElementById("calcFinance").addEventListener("click", calcFinance);
document.getElementById("captureFinanceLead").addEventListener("click", () => {
  leads.unshift({
    name: "Finance quote ·",
    source: "Calculator",
    interest: "Installment quote",
    score: 95,
    type: "hot",
    status: "Quote saved",
  });
  document.getElementById("statHot").textContent = String(+document.getElementById("statHot").textContent + 1);
  renderLeads("all");
  showToast("Hot lead created from finance quote");
});

async function checkAiHealth() {
  const status = document.getElementById("aiStatus");
  const toggle = document.getElementById("toggleAi");
  try {
    const res = await fetch(`${API_BASE}/api/health`);
    const data = await res.json();
    aiReady = Boolean(data.ai_ready);
    if (aiReady) {
      status.textContent = `AI ready · ${data.provider || "ai"} · ${data.model || "default"}`;
      toggle.checked = true;
      useAi = true;
      document.getElementById("automationModeLabel").textContent = `Live ${data.provider} + inventory context`;
    } else {
      status.textContent = data.hint || "Configure .env — see Settings (Groq recommended)";
    }
  } catch {
    aiReady = false;
    status.textContent = "Start demo server: python server.py (port 8765)";
  }
}

document.getElementById("toggleAi").addEventListener("change", (e) => {
  useAi = e.target.checked;
  document.getElementById("automationModeLabel").textContent = useAi
    ? aiReady
      ? "Live Gemini AI + inventory context"
      : "AI enabled (waiting for API key)"
    : "Rule-based";
  showToast(
    useAi
      ? aiReady
        ? "Live Gemini responses on"
        : "Turn on server + .env for real AI"
      : "Rules mode — predictable & lower cost",
  );
});

checkAiHealth();

renderInsights();
renderLeads();
renderChatList();
renderMessages();
renderInventory();
calcFinance();