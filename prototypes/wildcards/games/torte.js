// Landing rocket stages on a wedding cake that reaches into space.
Games.push({
  id: "torte",
  name: "Hochzeit im Orbit",
  mix: ["SpaceX", "Konditorei"],
  color: "#ff7fa6",
  ink: "#3b0f26",
  core: "Die Torte soll bis zum Mond reichen, und jede Schicht wird per Rakete geliefert. Du landest sie mit Restschub auf der Schicht darunter. Jede schiefe Landung lässt den Turm stärker schwanken.",
  twist: "Weiche Landungen an der Schwankung entlang beruhigen den Turm. Hektisches Gegensteuern verbrennt Sahne und Treibstoff.",
  spark: "Präzises Landen trifft Stapelspiel. Das Hindernis ist immer der Mist, den du selbst gebaut hast.",
  help: "W oder Leertaste zündet, A und D neigen die Rakete. Langsam, gerade und mittig aufsetzen.",
  touch: [["ArrowLeft", "↶"], ["Space", "Schub"], ["ArrowRight", "↷"]],

  Play: class extends Play {
    start() {
      this.layers = [{ shift: 0, tone: "#fff3e2", trim: "#ff8fb4" }];
      this.sway = 2;
      this.lives = 3;
      this.camera = 0;
      this.birds = [];
      this.rice = Array.from({ length: 70 }, () => [Math.random(), Math.random(), between(0.5, 1.8)]);
      this.arrive();
    }

    arrive() {
      const { width } = this.size;
      const tones = [["#fff3e2", "#ff8fb4"], ["#8a4b2d", "#fff"], ["#ffd1e0", "#e0456f"], ["#c9f0d4", "#4f9e6b"], ["#ffe9a8", "#e08a1f"], ["#d9ccff", "#7b4fd6"]];
      const [tone, trim] = pickOne(tones);
      this.rocket = { x: width / 2 + between(-width * 0.3, width * 0.3), y: this.top() + 400, moveX: between(-38, 38), moveY: -20, tilt: 0, fuel: 100, tone, trim };
      if (this.layers.length > 4) this.birds.push({ x: Math.random() < 0.5 ? -30 : width + 30, y: this.top() + between(110, 270), speed: between(60, 125) });
    }

    top() {
      return this.layers.length * 44;
    }

    // Sideways place of a layer, the higher the more it swings.
    place(number) {
      const high = number / 9;
      return this.size.width / 2 + this.layers.slice(0, number + 1).reduce((sum, layer) => sum + layer.shift, 0) + Math.sin(this.time * 1.3 - number * 0.05) * this.sway * Math.pow(high, 1.3) * 3;
    }

    step(delta) {
      const { rocket, input } = this;
      const burn = input.held("Space", "KeyW", "ArrowUp") && rocket.fuel > 0;
      rocket.burn = burn;
      rocket.tilt = clamp(rocket.tilt + input.side * 2.3 * delta, -0.75, 0.75);
      if (!input.side) rocket.tilt *= 1 - delta * 1.7;
      rocket.moveY -= 118 * delta;
      if (burn) {
        rocket.fuel -= delta * 15;
        rocket.moveY += Math.cos(rocket.tilt) * 285 * delta;
        rocket.moveX += Math.sin(rocket.tilt) * 285 * delta;
        Sound.play(95, 60, 0.07, "sawtooth", 0.05);
      }
      rocket.x += rocket.moveX * delta;
      rocket.y += rocket.moveY * delta;
      this.sway = Math.max(1, this.sway - delta * 0.09);
      const high = this.top();
      this.camera += (Math.max(0, high - 120) - this.camera) * Math.min(1, delta * 2);
      for (const bird of this.birds) {
        bird.x += bird.speed * delta * (bird.back ? -1 : 1);
        if (bird.x > this.size.width + 35) bird.back = true;
        if (bird.x < -35) bird.back = false;
        if (Math.hypot(bird.x - rocket.x, bird.y - rocket.y - 46) > 34) continue;
        rocket.moveX += bird.back ? -90 : 90;
        bird.gone = true;
        this.say(bird.x, this.screen(bird.y), "Taube!", "#fff", 24);
        this.burst(bird.x, this.screen(bird.y), 15, ["#fff", "#dfe8f4"]);
      }
      this.birds = this.birds.filter(bird => !bird.gone && bird.y > this.camera - 90);
      if (rocket.y <= high) this.touch();
      if (Math.abs(rocket.x - this.size.width / 2) > this.size.width / 2 + 70 || rocket.y > high + 680) this.fail("Ins All verloren");
      const lean = Math.abs(this.place(this.layers.length - 1) - this.size.width / 2);
      if (this.sway > 15 || lean > 185) this.end("Die Torte liegt auf der Schwiegermutter", "Meter Torte");
    }

    touch() {
      const { rocket } = this;
      const goal = this.place(this.layers.length - 1);
      const off = rocket.x - goal;
      const gentle = rocket.moveY > -105 && Math.abs(rocket.tilt) < 0.32;
      if (Math.abs(off) > 58) {
        if (rocket.y < this.top() - 90) this.fail("Daneben geliefert");
        return;
      }
      if (!gentle) {
        this.fail(rocket.moveY <= -105 ? "Zu schnell!" : "Zu schief!");
        return;
      }
      const perfect = Math.abs(off) < 11 && rocket.moveY > -65;
      this.layers.push({ shift: off, tone: rocket.tone, trim: rocket.trim });
      this.sway = Math.max(1, this.sway + Math.abs(off) * 0.075 + Math.abs(rocket.moveX) * 0.008 - (perfect ? 3 : 0.3));
      const gain = perfect ? 20 : 10;
      this.score += gain;
      this.say(rocket.x, this.screen(rocket.y) - 60, perfect ? "Perfekt, Turm beruhigt sich" : `+${gain} Meter`, perfect ? "#fff27a" : "#fff", perfect ? 30 : 24);
      this.burst(rocket.x, this.screen(rocket.y), 26, ["#fff", rocket.tone, rocket.trim]);
      Sound.play(perfect ? 600 : 300, perfect ? 1400 : 500, 0.25);
      this.arrive();
    }

    fail(reason) {
      const { rocket } = this;
      this.lives -= 1;
      this.sway += 1.5;
      this.shake = 15;
      this.say(this.size.width / 2, 250, reason, "#ff3d6a", 38);
      this.burst(clamp(rocket.x, 30, this.size.width - 30), this.screen(rocket.y), 70, ["#ff8a2a", "#fff", rocket.tone], 380);
      Sound.play(90, 25, 0.5, "square", 0.18);
      if (this.lives <= 0) this.end("Keine Raketen mehr, es gibt Obstsalat", "Meter Torte");
      else this.arrive();
    }

    screen(high) {
      return 520 - (high - this.camera);
    }

    draw(paint) {
      const { width, height } = this.size;
      const climb = clamp(this.camera / 900, 0, 1);
      const sky = [[120, 200, 255], [255, 200, 170]];
      const dark = [[10, 8, 38], [52, 20, 82]];
      const blend = index => `rgb(${sky[index].map((part, number) => Math.round(mix(part, dark[index][number], climb))).join(",")})`;
      paint.fillStyle = fade(paint, 0, height, blend(0), blend(1));
      paint.fillRect(0, 0, width, height);
      for (const [left, top, size] of this.rice) disc(paint, left * width, (top * height + this.camera * 0.1) % height, size, `rgba(255,255,255,${climb})`);
      const moon = 150 + (1 - climb) * 260;
      disc(paint, width * 0.82, moon - 190, 62, "#fdf3cf");
      disc(paint, width * 0.82 - 17, moon - 205, 13, "#e6d6a4");
      disc(paint, width * 0.82 + 20, moon - 173, 18, "#e6d6a4");
      for (let cloud = 0; cloud < 9; cloud += 1) {
        const top = this.screen(140 + cloud * 90);
        const left = (cloud * 283 + this.time * (7 + cloud)) % (width + 260) - 130;
        for (const [side, lift, size] of [[0, 0, 32], [34, 9, 25], [-34, 10, 24]]) disc(paint, left + side, top + lift, size * 1.3, `rgba(255,255,255,${0.72 - climb * 0.5})`, size * 0.72);
      }
      const jolt = this.shake * 0.5;
      paint.save();
      paint.translate(between(-jolt, jolt), between(-jolt, jolt));
      this.ground(paint, width);
      this.layers.forEach((layer, number) => this.drawLayer(paint, this.place(number), this.screen((number + 1) * 44), layer, number));
      for (const bird of this.birds) this.drawBird(paint, bird);
      this.drawRocket(paint);
      paint.restore();
      this.drawBits(paint);
      words(paint, `${count(this.score)} m Torte`, 18, 42, 30, "#fff", { align: "left", edge: "#7a1f4a" });
      words(paint, "Raketen " + "▲".repeat(Math.max(0, this.lives)), 18, 70, 18, "#fff", { align: "left", edge: "#7a1f4a" });
      words(paint, "Schwanken", width - 18, 32, 17, "#fff", { align: "right", edge: "#7a1f4a" });
      gauge(paint, width - 168, 41, 150, 11, this.sway / 15, this.sway > 9 ? "#ff3d5a" : "#fff27a");
      words(paint, "Treibstoff", width - 18, 75, 17, "#fff", { align: "right", edge: "#7a1f4a" });
      gauge(paint, width - 168, 84, 150, 11, this.rocket.fuel / 100, "#6fe0ff");
      const fast = this.rocket.moveY < -105;
      words(paint, `${count(Math.abs(this.rocket.moveY))} m/s`, this.rocket.x + 48, this.screen(this.rocket.y) - 40, 19, fast ? "#ff3d5a" : "#b6ff8a", { align: "left", edge: "#2b0a24" });
    }

    ground(paint, width) {
      const top = this.screen(0);
      if (top > 660) return;
      box(paint, 0, top, width, 140, "#5fbf62");
      for (let guest = 0; guest < width / 42; guest += 1) {
        const left = guest * 42 + 20;
        if (Math.abs(left - width / 2) < 110) continue;
        const jump = Math.abs(Math.sin(this.time * 4 + guest)) * 7;
        const green = guest % 4 === 0;
        box(paint, left - 10, top - 4 - jump, 20, 36, ["#2f2b46", "#e0456f", "#4f86d9", "#f2a93b"][guest % 4], 7);
        disc(paint, left, top - 13 - jump, 10, green ? "#9ccf7a" : "#f3c8a3");
      }
      box(paint, width / 2 - 120, top - 7, 240, 15, "#fff", 7);
      for (const side of [-90, 80]) box(paint, width / 2 + side, top + 6, 12, 42, "#d9c9c0", 3);
    }

    drawLayer(paint, left, top, layer, number) {
      if (top > 660 || top < -70) return;
      box(paint, left - 66, top + 3, 132, 42, "rgba(80,20,40,.25)", 9);
      box(paint, left - 64, top, 128, 43, layer.tone, 9);
      box(paint, left - 64, top, 128, 13, layer.trim, [9, 9, 0, 0]);
      for (let drop = 0; drop < 8; drop += 1) disc(paint, left - 56 + drop * 16, top + 12, 8, layer.trim, 8 + (drop * 7 + number * 3) % 7);
      for (let berry = 0; berry < 3; berry += 1) disc(paint, left - 36 + berry * 36, top + 31, 5, "#e0304f");
      box(paint, left + 46, top + 15, 18, 28, "rgba(80,20,40,.13)", [0, 0, 9, 0]);
    }

    drawBird(paint, bird) {
      const top = this.screen(bird.y);
      const flap = Math.sin(this.time * 15 + bird.speed) * 13;
      shape(paint, [[bird.x - 9, top], [bird.x - 30, top - flap], [bird.x + 3, top - 5]], "#dfe8f4");
      shape(paint, [[bird.x + 9, top], [bird.x + 30, top - flap], [bird.x - 3, top - 5]], "#fff");
      disc(paint, bird.x, top, 13, "#fff", 9);
      disc(paint, bird.x + (bird.back ? -12 : 12), top - 5, 7, "#fff");
    }

    drawRocket(paint) {
      const { rocket } = this;
      paint.save();
      paint.translate(rocket.x, this.screen(rocket.y));
      paint.rotate(rocket.tilt);
      if (rocket.burn) {
        const flame = 46 + Math.random() * 26;
        shape(paint, [[-15, -2], [15, -2], [0, flame]], "#ff8a2a");
        shape(paint, [[-8, -2], [8, -2], [0, flame * 0.62]], "#fff3a8");
      }
      for (const side of [-1, 1]) shape(paint, [[side * 20, -17], [side * 41, 0], [side * 34, 0], [side * 20, -7]], "#454b5c");
      box(paint, -25, -115, 50, 74, "#f4f7fb", 7);
      box(paint, 8, -115, 17, 74, "#cfd8e4", [0, 7, 7, 0]);
      shape(paint, [[-25, -113], [0, -160], [25, -113]], "#e0304f");
      disc(paint, 0, -84, 12, "#2d3c5c");
      disc(paint, -3, -87, 5, "#9fdcff");
      box(paint, -62, -44, 124, 41, rocket.tone, 9);
      box(paint, -62, -44, 124, 12, rocket.trim, [9, 9, 0, 0]);
      for (let drop = 0; drop < 7; drop += 1) disc(paint, -52 + drop * 17, -33, 8, rocket.trim, 9);
      paint.restore();
    }

    bot() {
      const { rocket, input } = this;
      const goal = this.place(this.layers.length - 1);
      const gap = goal - rocket.x;
      const high = rocket.y - this.top();
      const want = clamp(gap * 0.011 - rocket.moveX * 0.014, -0.36, 0.36) * (high < 30 ? 0.3 : 1);
      input.set("KeyA", rocket.tilt > want + 0.03);
      input.set("KeyD", rocket.tilt < want - 0.03);
      const fall = Math.abs(gap) > 42 && high < 130 ? 10 : -clamp(high * 0.55 + 30, 38, 150);
      input.set("Space", rocket.moveY < fall);
    }
  }
});
