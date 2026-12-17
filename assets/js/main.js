/* OMEGA Lab — small progressive enhancements, no dependencies. */
(function () {
  "use strict";
  document.documentElement.classList.remove("no-js");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Footer year */
  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();

  /* Nav: shadow once scrolled */
  var nav = document.querySelector(".nav");
  function onScroll() { nav.classList.toggle("scrolled", window.scrollY > 8); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* Mobile menu */
  var btn = document.getElementById("menuBtn");
  var links = document.getElementById("links");
  function setMenu(open) {
    links.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }
  btn.addEventListener("click", function () { setMenu(!links.classList.contains("open")); });
  links.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });

  /* Active section highlight in nav */
  var navLinks = Array.prototype.slice.call(links.querySelectorAll('a[href^="#"]:not(.btn)'));
  if ("IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    navLinks.forEach(function (a) {
      var s = document.querySelector(a.getAttribute("href"));
      if (s) spy.observe(s);
    });

    /* Reveal on scroll */
    var rv = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); rv.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".reveal").forEach(function (el) { rv.observe(el); });
  } else {
    document.querySelectorAll(".reveal").forEach(function (el) { el.classList.add("in"); });
  }

  /* Hero background: faint loss-landscape contours with a descent path
     into each minimum — a quiet nod to the "O" in OMEGA. */
  var svg = document.getElementById("contours");
  if (svg) {
    var NS = "http://www.w3.org/2000/svg";
    function el(name, attrs, parent) {
      var n = document.createElementNS(NS, name);
      for (var k in attrs) n.setAttribute(k, attrs[k]);
      (parent || svg).appendChild(n);
      return n;
    }
    function basin(cx, cy, rot, levels, scale, phase) {
      var g = el("g", { transform: "translate(" + cx + " " + cy + ") rotate(" + rot + ")" });
      for (var k = 1; k <= levels; k++) {
        var r = k * scale, d = "";
        for (var i = 0; i <= 96; i++) {
          var t = (i / 96) * Math.PI * 2;
          var w = 1 + 0.10 * Math.sin(2 * t + phase) * (k / levels) + 0.05 * Math.sin(3 * t - phase);
          var x = Math.cos(t) * r * 1.55 * w, yy = Math.sin(t) * r * w;
          d += (i ? "L" : "M") + x.toFixed(1) + " " + yy.toFixed(1);
        }
        el("path", { d: d + "Z", class: "c", opacity: (0.30 - k * 0.022).toFixed(3) }, g);
      }
      return g;
    }
    function descent(points, end) {
      var d = "M" + points[0].join(" ");
      for (var i = 1; i < points.length; i++) d += "L" + points[i].join(" ");
      var p = el("path", { d: d, class: "d", opacity: ".55" });
      el("circle", { cx: end[0], cy: end[1], r: 5, class: "m", opacity: ".7" });
      el("circle", { cx: end[0], cy: end[1], r: 12, fill: "none", stroke: "#c5050c", "stroke-width": 1, opacity: ".35" });
      if (!reduce && p.getTotalLength) {
        var L = p.getTotalLength();
        p.style.strokeDasharray = "4 6";
        p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 9000, iterations: Infinity, easing: "linear" });
      }
    }
    basin(150, 330, -18, 11, 22, 0.6);
    basin(1060, 230, 14, 11, 21, 2.1);
    descent([[-10, 70], [40, 140], [70, 205], [110, 262], [138, 306], [150, 330]], [150, 330]);
    descent([[1215, 520], [1180, 440], [1140, 360], [1100, 300], [1072, 256], [1060, 230]], [1060, 230]);
  }
})();
