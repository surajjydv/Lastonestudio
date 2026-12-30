(() => {
  // <!-- CHANGE WHATSAPP NUMBER HERE -->
  const WHATSAPP_NUMBER = "918126881641";

  const form = document.getElementById("political-lead-form");
  const statusEl = document.getElementById("pol-form-status");
  if (!form) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const name = form.elements.fullName.value.trim();
    const phone = form.elements.mobile.value.trim();
    const city = form.elements.city.value.trim();
    const goal = form.elements.interest.value.trim();
    const message = form.elements.message.value.trim();

    const text = [
      "Namaste Last One Studio Team,",
      `Naam: ${name}`,
      `Mobile: ${phone}`,
      `Sheher/Jila: ${city}`,
      `Kaam: ${goal}`,
      message ? `Message: ${message}` : ""
    ].filter(Boolean).join("\n");

    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
    if (statusEl) {
      statusEl.textContent = "WhatsApp khul raha hai — message send karein!";
    }
    window.open(waUrl, "_blank", "noopener,noreferrer");
  });
})();
