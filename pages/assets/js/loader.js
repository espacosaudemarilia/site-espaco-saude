async function loadComponent(id, file) {
  const el = document.getElementById(id);
  if (!el) return;

  const response = await fetch(file);
  const html = await response.text();
  el.innerHTML = html;
}

document.addEventListener("DOMContentLoaded", () => {
  loadComponent("site-header", "/assets/components/header.html");
  loadComponent("site-footer", "/assets/components/footer.html");
});