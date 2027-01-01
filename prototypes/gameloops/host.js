// Page around the prototypes: choice, preview, input, status line and dialogs.
{
  const find = id => document.getElementById(id);
  const canvas = find("field");
  const paint = canvas.getContext("2d", { alpha: false });
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tones = { gold: "#ffd066", red: "#ff5b4d", green: "#82dd72", blue: "#7fd6ff", violet: "#cf93ff" };
  const picks = [
    ["doppelschicht", "Hat den stärksten Aha Moment: Die Masse wächst und deine Armee wächst mit. Das wäre mein eigener Modus neben dem normalen Dungeon."],
    ["mahnung", "Der kleinste Einbau mit der größten Wirkung. Ein Knopf, und du bestimmst selbst, wie voll der Bildschirm wird. Gegnermassen sind damit kein Warten mehr."],
    ["geldsack", "Gibt jedem Lauf alle zwei Minuten eine echte Entscheidung und verbindet Altäre, Map und Gier, ohne etwas Bestehendes zu ersetzen."]
  ];
  const held = new Set();
  let current = Loops[0];
  let stage = null;
  let playing = false;
  let shown = null;
  let lastFrame = 0;
  let debt = 0;
  let hudWait = 0;
  let visible = true;
  let stick = null;
  let buttonMark = "";

  const store = {
    read(key) {
      try {
        return Number(localStorage.getItem(`overdue-loops-${key}`)) || 0;
      } catch {
        return 0;
      }
    },
    write(key, value) {
      try {
        localStorage.setItem(`overdue-loops-${key}`, String(value));
      } catch {
        // Ohne Speicher gibt es keinen Rekord, das Spiel läuft trotzdem.
      }
    }
  };

  function dress(element) {
    for (const icon of element.querySelectorAll("i[data-icon]")) {
      const rect = Sprites.icons[icon.dataset.icon];
      if (!rect) continue;
      const scale = (parseFloat(getComputedStyle(icon).getPropertyValue("--size")) || 28) / rect[2];
      icon.style.backgroundSize = `${Art.sheet.width * scale}px ${Art.sheet.height * scale}px`;
      icon.style.backgroundPosition = `${-rect[0] * scale}px ${-rect[1] * scale}px`;
    }
  }

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
  }

  // ---------- choosing and starting ----------

  function select(loop) {
    current = loop;
    find("name").textContent = find("covername").textContent = loop.name;
    find("coverline").textContent = loop.line;
    find("coverhelp").textContent = loop.help;
    find("core").textContent = loop.core;
    find("choice").textContent = loop.choice;
    find("fit").textContent = loop.fit;
    find("fittext").textContent = loop.fitText;
    find("risk").textContent = loop.risk;
    find("steps").innerHTML = loop.steps.map(([icon, text]) => `<li><i data-icon="${icon}"></i>${text}</li>`).join("");
    dress(find("steps"));
    for (const link of find("strip").children) link.setAttribute("aria-current", String(link.dataset.loop === loop.id));
    preview();
  }

  function preview() {
    playing = false;
    document.body.classList.remove("playing");
    start(true);
    // Die Vorschau springt gleich in volles Getümmel.
    for (let count = 0; count < 60 * 25 && !stage.over; count += 1) stage.step(1 / 60);
    if (stage.over) start(true);
    find("cover").hidden = false;
    find("hud").hidden = find("tools").hidden = true;
  }

  function play() {
    playing = true;
    document.body.classList.add("playing");
    start(false);
    find("cover").hidden = true;
    find("hud").hidden = find("tools").hidden = false;
    find("auto").setAttribute("aria-pressed", "false");
    canvas.focus({ preventScroll: true });
    refresh();
  }

  function start(auto) {
    stage = new Stage(current, { auto });
    shown = null;
    buttonMark = "";
    stick = null;
    held.clear();
    find("sheet").hidden = true;
    find("actions").innerHTML = "";
    find("notice").textContent = "";
    resize();
    stage.draw(paint, canvas.width, canvas.height);
    stage.follow(1);
  }

  // ---------- frame ----------

  function frame(now) {
    requestAnimationFrame(frame);
    const passed = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (!stage || !visible || document.hidden || calm && !playing) return;
    resize();
    read();
    debt += passed;
    while (debt >= 1 / 60) {
      debt -= 1 / 60;
      stage.step(1 / 60);
    }
    if (!playing && (stage.over || stage.time > 150)) start(true);
    stage.draw(paint, canvas.width, canvas.height);
    hudWait -= passed;
    if (!playing) return;
    if (shown !== (stage.over || stage.pending)) dialog();
    if (hudWait > 0) return;
    hudWait = 0.1;
    refresh();
  }

  function read() {
    if (!playing) return;
    const side = (held.has("KeyD") || held.has("ArrowRight") ? 1 : 0) - (held.has("KeyA") || held.has("ArrowLeft") ? 1 : 0);
    const down = (held.has("KeyS") || held.has("ArrowDown") ? 1 : 0) - (held.has("KeyW") || held.has("ArrowUp") ? 1 : 0);
    stage.input = stick && stick.moved ? { x: stick.x, y: stick.y } : { x: side, y: down };
    if (held.has("Space") && current.holdable && !stage.pending) current.press(stage);
  }

  function refresh() {
    const status = current.hud(stage);
    find("metertext").textContent = `${clockText(stage.time)}  ${status.title}`;
    find("meterbar").firstElementChild.style.width = `${clamp(status.share || 0, 0, 1) * 100}%`;
    find("meter").style.setProperty("--tone", tones[status.tone || "gold"]);
    const facts = find("facts");
    const rows = current.noBar ? status.facts : [[9, `${Math.ceil(stage.hero.health)}`], ...status.facts];
    if (facts.children.length !== rows.length) {
      facts.innerHTML = rows.map(([icon]) => `<span><i data-icon="${icon}"></i><b></b></span>`).join("");
      dress(facts);
    }
    rows.forEach((row, number) => facts.children[number].lastElementChild.textContent = row[1]);
    find("notice").textContent = stage.notice ? stage.notice.text : "";
    find("notice").className = stage.notice ? stage.notice.tone : "";
    const buttons = actions();
    const mark = buttons.map(button => button.label + button.note).join("|");
    if (mark === buttonMark) return;
    buttonMark = mark;
    find("actions").innerHTML = buttons.map((button, number) => `<button data-action="${number}"><i data-icon="${button.icon}"></i><span>${button.label}${button.note ? `<small>${button.note}</small>` : ""}</span><kbd>${button.key}</kbd></button>`).join("");
    dress(find("actions"));
  }

  function actions() {
    if (current.buttons) return current.buttons(stage);
    return current.action ? [{ ...current.action, key: "Leer", run: () => current.press(stage) }] : [];
  }

  // ---------- dialogs ----------

  function dialog() {
    shown = stage.over || stage.pending;
    const sheet = find("sheet");
    sheet.hidden = !shown;
    if (!shown) {
      sheet.innerHTML = "";
      canvas.focus({ preventScroll: true });
      return;
    }
    if (stage.over) {
      ending(sheet);
      return;
    }
    sheet.innerHTML = `<h2>${stage.pending.title}</h2><div id="panel"></div>`;
    const panel = find("panel");
    if (stage.pending.panel) {
      stage.pending.panel(panel);
      dress(panel);
      new MutationObserver(() => dress(panel)).observe(panel, { childList: true });
      return;
    }
    panel.innerHTML = `<div class="forms">${stage.pending.options.map((option, number) => `<button data-option="${number}"><i data-icon="${option.icon}"></i><strong>${option.name}</strong><span>${option.text}</span></button>`).join("")}</div>`;
    dress(panel);
  }

  function ending(sheet) {
    const { title, score, unit } = stage.over;
    const before = store.read(current.id);
    const fresh = score > before;
    if (fresh) store.write(current.id, score);
    sheet.innerHTML = `<h2>${title}</h2><div><div class="score">${amountText(score)}</div><p>${unit} in ${clockText(stage.time)} Minuten. ${fresh ? "Neuer Rekord." : `Rekord: ${amountText(before)}.`}</p></div><div class="row"><button class="seal" data-again>Noch einmal</button><button class="plain" data-leave>Anderen Loop wählen</button></div>`;
  }

  find("sheet").addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.option) stage.choose(Number(button.dataset.option));
    if (button.dataset.again !== undefined) play();
    if (button.dataset.leave !== undefined) preview();
  });

  // ---------- input ----------

  const walking = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"];

  addEventListener("keydown", event => {
    if (!playing || event.ctrlKey || event.metaKey || event.altKey) return;
    const onButton = event.target.closest && event.target.closest("button, a");
    if (onButton && (event.code === "Space" || event.code === "Enter")) return;
    if (event.code === "Escape") {
      preview();
      return;
    }
    const digit = /^(Digit|Numpad)([1-9])$/.exec(event.code);
    if (digit && !event.repeat) {
      const number = Number(digit[2]) - 1;
      if (stage.pending) stage.choose(number);
      else if (current.buttons && actions()[number]) actions()[number].run();
      event.preventDefault();
      return;
    }
    if (!walking.includes(event.code)) return;
    event.preventDefault();
    if (event.code === "Space" && !event.repeat && current.press && !stage.pending && !stage.over) current.press(stage);
    held.add(event.code);
  });
  addEventListener("keyup", event => held.delete(event.code));
  addEventListener("blur", () => held.clear());

  function worldSpot(event) {
    const box = canvas.getBoundingClientRect();
    return { x: stage.camera.x + ((event.clientX - box.left) / box.width - 0.5) * stage.view.width, y: stage.camera.y + ((event.clientY - box.top) / box.height - 0.5) * stage.view.height };
  }

  canvas.addEventListener("pointerdown", event => {
    if (!playing || stage.pending || stage.over) return;
    if (event.pointerType === "mouse") {
      if (event.button === 0) tap(event);
      return;
    }
    canvas.setPointerCapture(event.pointerId);
    if (stick) {
      tap(event);
      return;
    }
    stick = { pointer: event.pointerId, startX: event.clientX, startY: event.clientY, x: 0, y: 0, moved: false };
  });
  canvas.addEventListener("pointermove", event => {
    if (!playing || !stage) return;
    if (event.pointerType === "mouse") stage.pointerSpot = worldSpot(event);
    if (!stick || stick.pointer !== event.pointerId) return;
    const side = event.clientX - stick.startX;
    const down = event.clientY - stick.startY;
    const length = Math.hypot(side, down);
    if (length > 12) stick.moved = true;
    stick.x = side / Math.max(50, length);
    stick.y = down / Math.max(50, length);
  });
  for (const name of ["pointerup", "pointercancel"]) canvas.addEventListener(name, event => {
    if (!stick || stick.pointer !== event.pointerId) return;
    const quick = !stick.moved && name === "pointerup";
    stick = null;
    if (quick) tap(event);
  });

  function tap(event) {
    if (current.click) current.click(stage, worldSpot(event));
    else if (current.press) current.press(stage);
  }

  find("actions").addEventListener("pointerdown", event => {
    const button = event.target.closest("button");
    if (!button || stage.pending || stage.over) return;
    event.preventDefault();
    actions()[Number(button.dataset.action)].run();
  });
  find("actions").addEventListener("keydown", event => {
    const button = event.target.closest("button");
    if (!button || event.repeat || event.code !== "Enter" && event.code !== "Space") return;
    event.preventDefault();
    actions()[Number(button.dataset.action)].run();
  });
  find("play").addEventListener("click", play);
  find("again").addEventListener("click", play);
  find("leave").addEventListener("click", preview);
  find("auto").addEventListener("click", () => {
    stage.auto = !stage.auto;
    find("auto").setAttribute("aria-pressed", String(stage.auto));
    canvas.focus({ preventScroll: true });
  });
  find("sound").addEventListener("click", () => {
    Sound.on = !Sound.on;
    find("sound").setAttribute("aria-pressed", String(Sound.on));
    Sound.play("good");
    canvas.focus({ preventScroll: true });
  });

  // ---------- page ----------

  function route() {
    const loop = Loops.find(entry => entry.id === location.hash.slice(1)) || Loops[0];
    if (stage && loop === current) return;
    select(loop);
    const link = [...find("strip").children].find(entry => entry.dataset.loop === loop.id);
    find("strip").scrollTo({ left: link.offsetLeft - find("strip").clientWidth / 2 + link.clientWidth / 2 });
  }

  find("strip").innerHTML = Loops.map(loop => `<a href="#${loop.id}" data-loop="${loop.id}"><img src="assets/shots/${loop.id}.webp" alt="" width="480" height="300"><span>${loop.name}</span></a>`).join("");
  find("picklist").innerHTML = picks.map(([id, reason]) => `<div><a href="#${id}">${Loops.find(loop => loop.id === id).name}</a><p>${reason}</p></div>`).join("");
  document.addEventListener("click", event => {
    const link = event.target.closest("a[href^='#']");
    if (!link) return;
    event.preventDefault();
    history.replaceState(null, "", link.getAttribute("href"));
    route();
    find("stage").scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  });
  addEventListener("hashchange", route);
  new IntersectionObserver(entries => visible = entries[0].isIntersecting).observe(find("stage"));

  Promise.all([Art.load("assets/sprites.webp"), document.fonts.load("700 16px Body")]).then(() => {
    find("loading").hidden = true;
    dress(document);
    route();
    requestAnimationFrame(now => {
      lastFrame = now;
      frame(now);
    });
  }).catch(error => find("loading").textContent = `Laden fehlgeschlagen: ${error.message}`);
  self.Probe = { get stage() { return stage; }, select, play };
}
