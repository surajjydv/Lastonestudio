(() => {
  const params = new URLSearchParams(window.location.search);
  const ref = String(params.get("ref") || "").trim().slice(0, 40);
  const refEl = document.getElementById("thank-you-ref");
  if (refEl && /^[A-Z0-9-]+$/i.test(ref)) {
    refEl.textContent = `Reference ID: ${ref}`;
    refEl.hidden = false;
  }
})();
