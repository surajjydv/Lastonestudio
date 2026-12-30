(() => {
  const WHATSAPP_NUMBER = "918126881641";

  const form = document.getElementById("political-lead-form");
  const statusEl = document.getElementById("pol-form-status");
  if (!form) return;

  const submitBtn = form.querySelector('button[type="submit"]');
  let sending = false;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending || !form.reportValidity()) return;

    const name = form.elements.fullName.value.trim();
    const phone = form.elements.mobile.value.trim();
    const city = form.elements.city.value.trim();
    const goal = form.elements.interest.value.trim();
    const message = form.elements.message.value.trim();

    sending = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Bhej rahe hain...";
    }
    if (statusEl) statusEl.textContent = "Aapki query save aur send ho rahi hai...";

    try {
      const res = await fetch("/api/public-enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: name,
          phone,
          city,
          service: goal,
          message
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      if (statusEl) {
        statusEl.textContent = data.emailed
          ? `Dhanyavaad! Query (${data.refCode}) save aur email ho gayi hai. Jaldi call back milega.`
          : `Dhanyavaad! Query (${data.refCode}) hamare system me save ho gayi hai. Jaldi call back milega.`;
      }
      form.reset();
    } catch {
      const text = [
        "Namaste Last One Studio Team,",
        `Naam: ${name}`,
        `Mobile: ${phone}`,
        `Sheher/Jila: ${city}`,
        `Kaam: ${goal}`,
        message ? `Message: ${message}` : ""
      ].filter(Boolean).join("\n");
      if (statusEl) {
        statusEl.textContent = "Direct submit fail hua — WhatsApp par bhejne ke liye khul raha hai.";
      }
      window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    } finally {
      sending = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Submit Karo";
      }
    }
  });
})();
