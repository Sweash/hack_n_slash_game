// Page around the games: choice, preview, input and endings.
{
  const find = id => document.getElementById(id);
  const canvas = find("field");
  const paint = canvas.getContext("2d", { alpha: false });
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const size = { width: 1000, height: 600 };
  const picks = [
    ["ecke", "Jeder hat schon auf diese Ecke gewartet. Die Linie zeigt, dass es gleich passiert, und dann rührt niemand mehr die Maus an. Das ist Spannung ganz ohne Erklärung."],
    ["bombe", "Ein Wortwitz, der ein echtes Spielprinzip ergibt: Fallen, die wachsen müssen. Du baust im Kopf Kettenreaktionen für in zwölf Sekunden."],
    ["bass", "Die Masse gehört dir und wächst durch jeden besiegten Gegner. Aufbauen, zögern, Drop: Das ist schon ohne Punkte befriedigend."]
  ];
  let current = null;
  let play = null;
  let playing = false;
  let lastFrame = 0;
  let debt = 0;
  let visible = true;

  const store = {
    read(key) {
      try {
        return Number(localStorage.getItem(`wildcards-${key}`)) || 0;
      } catch {
        return 0;
      }
    },
    write(key, value) {
      try {
        localStorage.setItem(`wildcards-${key}`, String(value));
      } catch {
        // Ohne Speicher gibt es nur keinen Rekord.
      }
    }
  };

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 1.75);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    size.width = width / height * size.height;
  }

  function begin(auto) {
    resize();
    play = new current.Play(size, { auto });
    find("ending").hidden = true;
  }

  function preview() {
    playing = false;
    document.body.classList.remove("playing");
    begin(true);
    for (let number = 0; number < 60 * 9 && !play.over; number += 1) play.tick(1 / 60);
    if (play.over) begin(true);
    find("cover").hidden = false;
    find("bar").hidden = true;
    show();
  }

  function start() {
    playing = true;
    document.body.classList.add("playing");
    find("cover").hidden = true;
    find("bar").hidden = false;
    find("auto").setAttribute("aria-pressed", "false");
    find("touch").hidden = !matchMedia("(pointer: coarse)").matches || !current.touch.length;
    begin(false);
    canvas.focus({ preventScroll: true });
    find("stage").scrollIntoView({ block: "start" });
  }

  function select(game) {
    current = game;
    document.documentElement.style.setProperty("--tone", game.color);
    document.documentElement.style.setProperty("--ink", game.ink);
    find("mix").textContent = game.mix.join(" × ");
    find("title").textContent = game.name;
    for (const part of ["help", "core", "twist", "spark"]) find(part).textContent = game[part];
    for (const link of find("strip").children) link.setAttribute("aria-current", String(link.dataset.game === game.id));
    find("touch").innerHTML = game.touch.map(([code, label]) => `<button data-code="${code}">${label}</button>`).join("");
    preview();
  }

  function show() {
    const scale = canvas.height / size.height;
    paint.setTransform(scale, 0, 0, scale, 0, 0);
    paint.globalAlpha = 1;
    paint.globalCompositeOperation = "source-over";
    paint.setLineDash([]);
    play.draw(paint);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const passed = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (!visible || document.hidden || calm && !playing) return;
    resize();
    debt += passed;
    while (debt >= 1 / 60) {
      debt -= 1 / 60;
      play.tick(1 / 60);
    }
    if (!playing && (play.over || play.time > 75)) begin(true);
    show();
    if (playing && play.over && find("ending").hidden) ending();
  }

  function ending() {
    const { title, unit, score } = play.over;
    const best = store.read(current.id);
    if (score > best) store.write(current.id, score);
    find("ending").innerHTML = `<h2>${title}</h2><strong>${count(score)}</strong><p>${unit}. ${score > best ? "Neuer Rekord!" : `Rekord: ${count(best)}.`}</p><div class="row"><button class="big" data-again>Noch einmal</button><button class="link" data-leave>Anderes Spiel</button></div>`;
    find("ending").hidden = false;
  }

  find("ending").addEventListener("click", event => {
    if (event.target.closest("[data-again]")) start();
    if (event.target.closest("[data-leave]")) preview();
  });

  // ---------- input ----------

  const codes = /^(Key[A-Z]|Arrow(Up|Down|Left|Right)|Space|Digit[1-9]|Numpad[1-9])$/;
  addEventListener("keydown", event => {
    if (!playing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === "Escape") {
      preview();
      return;
    }
    if (!codes.test(event.code) || event.target.closest("button, a") && event.code === "Space") return;
    event.preventDefault();
    if (!event.repeat) play.input.set(event.code.replace("Numpad", "Digit"), true);
  });
  addEventListener("keyup", event => play && play.input.set(event.code.replace("Numpad", "Digit"), false));
  addEventListener("blur", () => {
    if (!play || !playing) return;
    play.input.down.clear();
    play.input.point.down = false;
  });

  function aim(event, down) {
    if (!playing || play.auto) return;
    const frameBox = canvas.getBoundingClientRect();
    play.input.aim((event.clientX - frameBox.left) / frameBox.width * size.width, (event.clientY - frameBox.top) / frameBox.height * size.height, down);
  }
  canvas.addEventListener("pointerdown", event => {
    if (!playing || event.button > 0) return;
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
    aim(event, true);
  });
  canvas.addEventListener("pointermove", event => aim(event));
  for (const name of ["pointerup", "pointercancel"]) canvas.addEventListener(name, event => aim(event, false));

  const pressed = new Map();
  find("touch").addEventListener("pointerdown", event => {
    const button = event.target.closest("button");
    if (!button) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    pressed.set(event.pointerId, button);
    button.classList.add("on");
    play.input.set(button.dataset.code, true);
  });
  for (const name of ["pointerup", "pointercancel"]) find("touch").addEventListener(name, event => {
    const button = pressed.get(event.pointerId);
    if (!button) return;
    pressed.delete(event.pointerId);
    button.classList.remove("on");
    play.input.set(button.dataset.code, false);
  });

  find("play").addEventListener("click", start);
  find("again").addEventListener("click", start);
  find("leave").addEventListener("click", preview);
  find("auto").addEventListener("click", () => {
    play.auto = !play.auto;
    play.input.down.clear();
    play.input.point.down = false;
    find("auto").setAttribute("aria-pressed", String(play.auto));
    canvas.focus({ preventScroll: true });
  });
  find("sound").addEventListener("click", () => {
    Sound.on = !Sound.on;
    find("sound").setAttribute("aria-pressed", String(Sound.on));
    Sound.play(400, 800, 0.15);
    canvas.focus({ preventScroll: true });
  });

  // ---------- page ----------

  function route() {
    const game = Games.find(entry => entry.id === location.hash.slice(1)) || Games[0];
    if (game === current) return;
    select(game);
    const link = [...find("strip").children].find(entry => entry.dataset.game === game.id);
    find("strip").scrollTo({ left: link.offsetLeft - find("strip").clientWidth / 2 + link.clientWidth / 2 });
  }

  find("strip").innerHTML = Games.map(game => `<a href="#${game.id}" data-game="${game.id}" style="--own:${game.color}"><img src="shots/${game.id}.webp" alt="" width="480" height="300"><span>${game.name}</span></a>`).join("");
  find("picks").innerHTML = picks.map(([id, reason]) => `<div><a href="#${id}">${Games.find(game => game.id === id).name}</a><p>${reason}</p></div>`).join("");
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

  document.fonts.load("20px 'Lilita One'").catch(() => null).then(() => {
    find("loading").hidden = true;
    route();
    requestAnimationFrame(now => {
      lastFrame = now;
      frame(now);
    });
  });
  self.Probe = { get play() { return play; } };
}
