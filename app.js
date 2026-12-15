(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const themeButton = $("theme");
  const themeIcon = themeButton?.querySelector(".material-symbols-rounded");
  const grid = $("projectGrid");
  const year = $("year");
  const topLine = $("topline");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (year) year.textContent = new Date().getFullYear();

  function setTheme(theme) {
    root.dataset.theme = theme;
    if (themeIcon) themeIcon.textContent = theme === "dark" ? "light_mode" : "dark_mode";
    try { localStorage.setItem("maxim_theme", theme); } catch {}
  }

  let savedTheme = "dark";
  try { savedTheme = localStorage.getItem("maxim_theme") || "dark"; } catch {}
  setTheme(savedTheme === "light" ? "light" : "dark");

  themeButton?.addEventListener("click", () => {
    setTheme(root.dataset.theme === "dark" ? "light" : "dark");
  });

  const fallbackProjects = [
    { title: "Мотор на велосипеде", category: "HARDWARE / DIY", icon: "construction", desc: "Проект по установке и настройке мотора на велосипед: идея, подбор компонентов и сборка.", tag: "ВЕЛО · МЕХАНИКА" },
    { title: "Тренировка кастомного ИИ", category: "AI / EXPERIMENTS", icon: "smart_toy", desc: "Эксперименты с обучением и настройкой собственного ИИ под конкретные задачи.", tag: "AI PROJECT" },
    { title: "WindowPixel", category: "PYTHON / OPEN SOURCE", icon: "grid_on", desc: "Набор Python-библиотек для пиксельной графики, рисования, ввода и работы с пиксельными данными.", tag: "PYTHON LIBRARIES", url: "https://github.com/maxidomer/windowpixel" }
  ];

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>'"]/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
  }[char]));

  function declension(number) {
    const n = Math.abs(number) % 100;
    const last = n % 10;
    if (n > 10 && n < 20) return "проектов";
    if (last > 1 && last < 5) return "проекта";
    if (last === 1) return "проект";
    return "проектов";
  }

  function observeReveal(element) {
    if (reduceMotion || !("IntersectionObserver" in window)) {
      element.classList.add("visible");
      return;
    }
    revealObserver.observe(element);
  }

  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12 });

  document.querySelectorAll(".reveal").forEach(observeReveal);

  function attachTilt(card) {
    if (reduceMotion || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `perspective(850px) rotateY(${x * 7}deg) rotateX(${-y * 7}deg) translateY(-4px)`;
    });
    card.addEventListener("pointerleave", () => { card.style.transform = ""; });
  }

  function renderProjects(projects) {
    if (!grid) return;
    grid.replaceChildren();
    projects.forEach((project, index) => {
      const card = document.createElement("article");
      card.className = "card reveal";
      const link = project.url
        ? `<a class="card-link" href="${escapeHtml(project.url)}" target="_blank" rel="noopener noreferrer">ОТКРЫТЬ ПРОЕКТ <span class="material-symbols-rounded">north_east</span></a>`
        : "";
      card.innerHTML = `
        <div class="cardicon"><span class="material-symbols-rounded">${escapeHtml(project.icon || "code")}</span></div>
        <span class="num">${String(index + 1).padStart(2, "0")} — ${escapeHtml(project.category || "PROJECT")}</span>
        <h3>${escapeHtml(project.title)}</h3>
        <p>${escapeHtml(project.desc)}</p>
        <span class="tag"><span class="material-symbols-rounded">sell</span>${escapeHtml(project.tag || "PROJECT")}</span>
        ${link}
      `;
      grid.appendChild(card);
      observeReveal(card);
      attachTilt(card);
    });
    const hint = $("projectHint");
    if (hint) hint.textContent = `${projects.length} ${declension(projects.length)} / SELECTED WORK`;
  }

  fetch("projects.json", { cache: "no-cache" })
    .then((response) => {
      if (!response.ok) throw new Error("Не удалось загрузить список проектов");
      return response.json();
    })
    .then((projects) => renderProjects(Array.isArray(projects) && projects.length ? projects : fallbackProjects))
    .catch((error) => {
      console.warn(error);
      renderProjects(fallbackProjects);
    });

  if (topLine) {
    const updateProgress = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      topLine.style.width = (max > 0 ? window.scrollY / max * 100 : 0) + "%";
    };
    window.addEventListener("scroll", updateProgress, { passive: true });
    updateProgress();
  }

  // Lightweight animated particle network; pauses when the tab is hidden.
  (() => {
    const canvas = $("webgl-bg");
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    let width = 0, height = 0, ratio = 1, particles = [], frame = 0, time = 0;
    let pointerX = -10000, pointerY = -10000;

    function resize() {
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.min(110, Math.max(42, Math.floor(width * height / 13000)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.2,
        vy: (Math.random() - 0.5) * 0.2,
        radius: Math.random() * 1.5 + 0.4,
        phase: Math.random() * Math.PI * 2
      }));
    }

    function draw() {
      context.clearRect(0, 0, width, height);
      time += 0.006;
      const glow = context.createRadialGradient(width * 0.52, height * 0.18, 0, width * 0.52, height * 0.18, Math.max(width, height) * 0.75);
      glow.addColorStop(0, "rgba(125,65,255,.12)");
      glow.addColorStop(0.5, "rgba(70,30,150,.04)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      context.fillStyle = glow;
      context.fillRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        if (!reduceMotion) {
          a.x += a.vx + Math.sin(time + a.phase) * 0.03;
          a.y += a.vy;
          if (a.x < -10) a.x = width + 10;
          if (a.x > width + 10) a.x = -10;
          if (a.y < -10) a.y = height + 10;
          if (a.y > height + 10) a.y = -10;
          const dx = a.x - pointerX, dy = a.y - pointerY;
          const distance = Math.hypot(dx, dy);
          if (distance < 135 && distance > 0) {
            a.x += dx / distance * 0.16;
            a.y += dy / distance * 0.16;
          }
        }
        context.beginPath();
        context.arc(a.x, a.y, a.radius, 0, Math.PI * 2);
        context.fillStyle = "rgba(190,145,255,.62)";
        context.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          const distance = Math.hypot(a.x - b.x, a.y - b.y);
          if (distance < 100) {
            context.beginPath();
            context.moveTo(a.x, a.y);
            context.lineTo(b.x, b.y);
            context.strokeStyle = `rgba(130,90,230,${(1 - distance / 100) * 0.1})`;
            context.lineWidth = 0.65;
            context.stroke();
          }
        }
      }
      if (!reduceMotion && !document.hidden) frame = requestAnimationFrame(draw);
    }

    function start() {
      cancelAnimationFrame(frame);
      if (reduceMotion) { draw(); return; }
      draw();
    }

    resize();
    start();
    window.addEventListener("resize", () => { resize(); start(); });
    window.addEventListener("pointermove", (event) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
    }, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) cancelAnimationFrame(frame);
      else start();
    });
  })();

  const scene = $("scene");
  const core = $("core");
  if (scene && core && !reduceMotion) {
    scene.addEventListener("pointermove", (event) => {
      if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
      const rect = scene.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      core.style.transform = `translateY(-5px) rotateY(${x * 18}deg) rotateX(${-y * 18}deg)`;
    });
    scene.addEventListener("pointerleave", () => { core.style.transform = ""; });
  }
})();