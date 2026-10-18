# Zhang Lab · UW–Madison

Website for the lab of [Prof. Jiawei Zhang](https://jwzhang.netlify.app/), Department of Computer Sciences, University of Wisconsin–Madison.

**Live:** https://darcyddx.github.io/zhang-lab/

## Design: "Loss Landscape"

The lab works on optimization, generative models and decision-making, so the whole site speaks the visual language of optimization:

- **Hero:** a live loss surface drawn with marching-squares contours. Optimizers (SGD, Momentum, Adam) descend into minima on their own. Click anywhere to release all three from the same point and watch them race. The cursor shows `f(x)`, `‖∇f‖` and the descent direction.
- **Sections as iterates:** `x₀ Research → x₁ People → x₂ Publications → x₃ News → x* Join`.
- **Convergence rail:** on wide screens, scroll progress is plotted as a loss curve in the left margin. Click it to jump.
- **Research visuals:** primal–dual iterates on a polytope, reverse diffusion (noise → swiss roll / ∇ / two moons), and energy packets flowing through a power network.
- **Contour avatars:** each member gets a unique, seeded mini-landscape as a placeholder portrait.
- **x\* finale:** particles spiral into an attractor.
- UW badger red on ink or cream, light and dark themes, set in Fraunces, Inter and JetBrains Mono. Honors `prefers-reduced-motion`.

## Structure

```
index.html          page markup (content placeholders for now)
assets/css/style.css  theme tokens, layout, responsive rules
assets/js/main.js     all canvas visuals & interactions (no dependencies)
assets/img/mark.svg   logo / favicon
```

No build step. Serve locally with:

```bash
python3 -m http.server 4173
```

Deployed with GitHub Pages from the `main` branch.
