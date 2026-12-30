(() => {
  const FORMSUBMIT_ENDPOINT = "https://formsubmit.co/ajax/lastnestudiobusiness@gmail.com";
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
    if (statusEl) statusEl.textContent = "Aapki query team ko bheji ja rahi hai...";

    try {
      const res = await fetch(FORMSUBMIT_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        credentials: "omit",
        body: JSON.stringify({
          _subject: `New Political Campaign Query — ${name} (${city})`,
          _template: "table",
          _captcha: "false",
          Name: name,
          Mobile: phone,
          "Sheher / Jila": city,
          Service: goal,
          Message: message || "-"
        })
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      if (statusEl) {
        statusEl.textContent = "Dhanyavaad! Aapki query Last One Studio team ko email ho gayi hai. Jaldi call back milega.";
      }
      form.reset();
    } catch {
      // Fallback: open WhatsApp with the pre-filled query so no lead is lost
      const text = [
        "Namaste Last One Studio Team,",
        `Naam: ${name}`,
        `Mobile: ${phone}`,
        `Sheher/Jila: ${city}`,
        `Kaam: ${goal}`,
        message ? `Message: ${message}` : ""
      ].filter(Boolean).join("\n");
      if (statusEl) {
        statusEl.textContent = "Direct email fail hua — WhatsApp par send karne ke liye khul raha hai.";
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
