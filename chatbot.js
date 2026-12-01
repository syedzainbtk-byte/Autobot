const messagesEl = document.getElementById("waMessages");

const form = document.getElementById("waForm");

const input = document.getElementById("waInput");

const statusEl = document.getElementById("waStatus");

const statusPulse = document.getElementById("statusPulse");

const stockRail = document.getElementById("stockRail");

const quickChips = document.getElementById("quickChips");

const scrollFab = document.getElementById("scrollFab");

const leadToast = document.getElementById("leadToast");

const btnClear = document.getElementById("btnClear");



/** @type {{ role: string, text: string }[]} */

let history = [];



let aiReady = false;

let welcomeShown = false;



const fmtPkr = (n) =>

  new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 }).format(n);



function timeLabel() {

  return new Date().toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" });

}



function scrollToBottom(smooth = true) {

  messagesEl.scrollTo({

    top: messagesEl.scrollHeight,

    behavior: smooth ? "smooth" : "auto",

  });

}



function isNearBottom() {

  const gap = messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight;

  return gap < 80;

}



function appendMsg(text, outgoing = false, opts = {}) {

  const { typing = false, error = false } = opts;

  const row = document.createElement("div");

  row.className = `bubble-row ${outgoing ? "bubble-row--out" : "bubble-row--in"}${error ? " bubble-row--error" : ""}`;



  const bubble = document.createElement("div");

  bubble.className = "bubble";



  if (typing) {

    bubble.classList.add("bubble--typing");

    bubble.setAttribute("aria-label", "Assistant is typing");

    for (let i = 0; i < 3; i++) {

      const dot = document.createElement("span");

      dot.setAttribute("aria-hidden", "true");

      bubble.appendChild(dot);

    }

  } else {

    bubble.textContent = text;

  }

  row.appendChild(bubble);



  if (!typing) {

    const time = document.createElement("span");

    time.className = "bubble__time";

    time.textContent = timeLabel();

    row.appendChild(time);

  }



  messagesEl.appendChild(row);

  if (isNearBottom()) scrollToBottom();

  else scrollFab.hidden = false;



  return row;

}



function showLeadToast() {

  leadToast.hidden = false;

  requestAnimationFrame(() => leadToast.classList.add("is-visible"));

  clearTimeout(showLeadToast._t);

  showLeadToast._t = setTimeout(() => {

    leadToast.classList.remove("is-visible");

    setTimeout(() => {

      leadToast.hidden = true;

    }, 400);

  }, 4200);

}



function showWelcome() {

  if (welcomeShown) return;

  welcomeShown = true;

  appendMsg(

    "Assalam o Alaikum! Main Demo Motors ka AI assistant hoon.\nStock, price, finance ya visit — jo bhi chahiye likh dein, ya neeche card/chip se tap karein.",

    false,

  );

}



function buildStockRail() {

  stockRail.innerHTML = "";

  DEMO_INVENTORY.forEach((car) => {

    const btn = document.createElement("button");

    btn.type = "button";

    btn.className = "stock-card";

    btn.innerHTML = `

      <img src="${car.img}" alt="" loading="lazy" width="132" height="72" />

      <div class="stock-card__body">

        <div class="stock-card__name">${car.make} ${car.model}</div>

        <div class="stock-card__price">PKR ${fmtPkr(car.price)}</div>

      </div>

    `;

    btn.addEventListener("click", () => {

      sendUserMessage(`${car.make} ${car.model} ${car.year} — is ki detail aur price bata dein`);

    });

    stockRail.appendChild(btn);

  });

}



function autoGrowTextarea() {

  input.style.height = "auto";

  input.style.height = `${Math.min(input.scrollHeight, 120)}px`;

}



input.addEventListener("input", autoGrowTextarea);



input.addEventListener("keydown", (e) => {

  if (e.key === "Enter" && !e.shiftKey) {

    e.preventDefault();

    form.requestSubmit();

  }

});



messagesEl.addEventListener("scroll", () => {

  scrollFab.hidden = isNearBottom();

});



scrollFab.addEventListener("click", () => scrollToBottom());



async function checkHealth() {

  try {

    const res = await fetch("/api/health");

    const data = await res.json();

    aiReady = data.ai_ready;

    statusPulse.dataset.state = aiReady ? "online" : "offline";

    statusEl.textContent = aiReady

      ? `Online · ${data.provider} · ${data.model || "ready"}`

      : data.hint || "Add GROQ_API_KEY in .env";

    if (!aiReady && data.note) statusEl.textContent += " · " + data.note;

  } catch {

    aiReady = false;

    statusPulse.dataset.state = "offline";

    statusEl.textContent = "Server offline — run python server.py";

  }

}



async function askAi(text) {

  const res = await fetch("/api/chat", {

    method: "POST",

    headers: { "Content-Type": "application/json" },

    body: JSON.stringify({

      message: text,

      history,

      inventory: DEMO_INVENTORY,

    }),

  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) throw new Error(data.detail || res.statusText);

  return data.reply;

}



let sendLock = false;



async function sendUserMessage(text) {

  const trimmed = text.trim();

  if (!trimmed || sendLock) return;



  appendMsg(trimmed, true);

  history.push({ role: "user", text: trimmed });

  input.value = "";

  autoGrowTextarea();



  sendLock = true;

  input.disabled = true;

  form.querySelector("button").disabled = true;

  quickChips.querySelectorAll("button").forEach((b) => (b.disabled = true));

  stockRail.querySelectorAll("button").forEach((b) => (b.disabled = true));



  const typingRow = appendMsg("", false, { typing: true });



  try {

    let reply;

    try {

      reply = await askAi(trimmed);

    } catch (err) {

      if (!aiReady) {

        throw new Error(

          "Start python server.py and set GROQ_API_KEY in .env (console.groq.com/keys).",

        );

      }

      throw err;

    }

    typingRow.remove();

    const clean = reply.replace(/\s*\[POTENTIAL_LEAD\]\s*$/i, "").trim();

    appendMsg(clean, false);

    history.push({ role: "bot", text: clean });

    if (/\[POTENTIAL_LEAD\]/i.test(reply)) showLeadToast();

  } catch (err) {

    typingRow.remove();

    appendMsg(String(err.message), false, { error: true });

  }



  sendLock = false;

  input.disabled = false;

  form.querySelector("button").disabled = false;

  quickChips.querySelectorAll("button").forEach((b) => (b.disabled = false));

  stockRail.querySelectorAll("button").forEach((b) => (b.disabled = false));

  input.focus();

}



form.addEventListener("submit", (e) => {

  e.preventDefault();

  sendUserMessage(input.value);

});



quickChips.addEventListener("click", (e) => {

  const btn = e.target.closest("button[data-msg]");

  if (!btn) return;

  sendUserMessage(btn.dataset.msg);

});



btnClear.addEventListener("click", () => {

  if (sendLock) return;

  history = [];

  welcomeShown = false;

  while (messagesEl.children.length > 1) {

    messagesEl.lastChild.remove();

  }

  showWelcome();

  input.focus();

});



buildStockRail();

checkHealth().then(showWelcome);

setInterval(checkHealth, 45000);
