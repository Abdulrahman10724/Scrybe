// Sections below the fold mount while the page scrolls past them, which moves
// the target. Scroll, then correct the position once the page has settled.
export function scrollToSection(id) {
  const element = document.getElementById(id);
  if (!element) return;
  element.scrollIntoView({ behavior: "smooth" });

  let lastTop = null;
  let checks = 0;
  const settle = () => {
    const top = element.getBoundingClientRect().top;
    checks += 1;
    if (top !== lastTop && checks < 20) {
      lastTop = top;
      setTimeout(settle, 150);
      return;
    }
    if (Math.abs(top) > 4) element.scrollIntoView();
  };
  setTimeout(settle, 300);
}
