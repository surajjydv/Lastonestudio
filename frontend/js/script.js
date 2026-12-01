const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".primary-nav");

if (menuButton && navigation) {
  const header = menuButton.closest(".site-header");
  const mobileNav = window.matchMedia("(max-width: 1100px)");

  function setMenuOpen(open) {
    const expanded = mobileNav.matches && open;
    menuButton.setAttribute("aria-expanded", String(expanded));
    menuButton.setAttribute("aria-label", expanded ? "Close menu" : "Open menu");
    navigation.classList.toggle("is-open", expanded);
    navigation.inert = mobileNav.matches && !expanded;

    if (!expanded) {
      navigation.querySelectorAll(".nav-dropdown[open]").forEach((dropdown) => {
        dropdown.open = false;
      });
    }
  }

  setMenuOpen(false);

  menuButton.addEventListener("click", () => {
    setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
  });

  navigation.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenuOpen(false);
  });

  document.addEventListener("pointerdown", (event) => {
    if (menuButton.getAttribute("aria-expanded") === "true" && !header.contains(event.target)) {
      setMenuOpen(false);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
      setMenuOpen(false);
      menuButton.focus();
    }
  });

  mobileNav.addEventListener("change", () => setMenuOpen(false));
}

if (window.matchMedia("(pointer: fine)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const cursor = document.createElement("span");
  cursor.className = "custom-cursor";
  cursor.setAttribute("aria-hidden", "true");
  const cursorSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  cursorSvg.setAttribute("viewBox", "0 0 56 100");
  cursorSvg.setAttribute("focusable", "false");
  const cursorPath = "M 0 0 L 53 59 L 29 58 L 42 92 L 34 96 L 18 64 L 1 81 Z";
  [
    ["cursor-shadow", "#064b45", "4"],
    ["cursor-neon", "#37f5d6", "2.5"],
    ["cursor-highlight", "#e7fff9", "0.7"]
  ].forEach(([className, color, width]) => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("class", className);
    path.setAttribute("d", cursorPath);
    path.setAttribute("fill", "rgba(80, 255, 225, 0.1)");
    path.setAttribute("stroke", color);
    path.setAttribute("stroke-width", width);
    path.setAttribute("stroke-linejoin", "round");
    cursorSvg.append(path);
  });
  cursor.append(cursorSvg);
  document.body.append(cursor);
  document.body.classList.add("has-custom-cursor");
  let cursorX = 0;
  let cursorY = 0;
  let cursorFrame = 0;

  document.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    cursorX = event.clientX;
    cursorY = event.clientY;
    cursor.classList.add("is-visible");

    if (!cursorFrame) {
      cursorFrame = window.requestAnimationFrame(() => {
        cursor.style.transform = `translate3d(${cursorX}px, ${cursorY}px, 0)`;
        cursorFrame = 0;
      });
    }
  });

  document.addEventListener("pointerover", (event) => {
    if (!(event.target instanceof Element)) return;
    cursor.classList.toggle(
      "is-active",
      Boolean(event.target.closest("a, button, summary, [role='button'], input, select, textarea"))
    );
  });

  document.addEventListener("pointerdown", () => cursor.classList.add("is-pressed"));
  document.addEventListener("pointerup", () => cursor.classList.remove("is-pressed"));
  document.addEventListener("pointerout", (event) => {
    if (!event.relatedTarget) cursor.classList.remove("is-visible");
  });
  window.addEventListener("blur", () => cursor.classList.remove("is-visible"));
}

const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll(".reveal").forEach((element) => revealObserver.observe(element));
document.querySelector("#year").textContent = new Date().getFullYear();

const projectForm = document.querySelector("#project-enquiry-form");

if (projectForm) {
  const projectTypes = {
    "film-production": "Film Production",
    "commercial-advertisement": "Commercial Advertisement",
    "music-video": "Music Video",
    photography: "Photography",
    videography: "Videography",
    "video-editing": "Video Editing",
    "social-media-management": "Social Media Management",
    "digital-marketing": "Digital Marketing",
    other: "Other / Custom Project"
  };
  const queryParams = new URLSearchParams(window.location.search);
  const requestedType = queryParams.get("type");
  if (requestedType && projectTypes[requestedType]) {
    projectForm.elements.projectType.value = projectTypes[requestedType];
  }

  const serviceChoices = projectForm.querySelectorAll('input[name="services"]');
  const requestedServices = (queryParams.get("services") || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (requestedServices.length > 0) {
    serviceChoices.forEach((choice) => {
      if (requestedServices.includes(choice.value.toLowerCase())) {
        choice.checked = true;
      }
    });
  }

  const requestedPkg = queryParams.get("pkg");
  if (requestedPkg && projectForm.elements.selectedPackage) {
    projectForm.elements.selectedPackage.value = requestedPkg;
  }
  const requestedEstimate = queryParams.get("estimate");
  if (requestedEstimate && projectForm.elements.budget && !projectForm.elements.budget.value) {
    projectForm.elements.budget.value = requestedEstimate;
  }
  const requestedNotes = queryParams.get("notes");
  if (requestedNotes && projectForm.elements.description && !projectForm.elements.description.value) {
    projectForm.elements.description.value = requestedNotes;
  }

  const serviceError = document.querySelector("#services-error");
  const references = projectForm.elements.references;
  const submissionState = document.querySelector("#submission-state");

  serviceChoices.forEach((choice) => {
    choice.addEventListener("change", () => {
      if ([...serviceChoices].some((service) => service.checked)) {
        serviceError.textContent = "";
        projectForm.querySelector(".project-services").removeAttribute("aria-invalid");
      }
    });
  });

  projectForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const selectedServices = [...serviceChoices].filter((service) => service.checked);
    if (selectedServices.length === 0) {
      serviceError.textContent = "Select at least one service to continue.";
      projectForm.querySelector(".project-services").setAttribute("aria-invalid", "true");
      serviceChoices[0].focus();
      return;
    }

    const referenceLinks = references.value.split("\n").map((link) => link.trim()).filter(Boolean);
    const hasInvalidReference = referenceLinks.some((link) => {
      try {
        const parsedLink = new URL(link);
        return !["http:", "https:"].includes(parsedLink.protocol);
      } catch {
        return true;
      }
    });
    references.setCustomValidity(hasInvalidReference ? "Enter complete http:// or https:// links, one per line." : "");
    if (!projectForm.reportValidity()) return;

    const payload = {
      fullName: projectForm.elements.fullName.value.trim(),
      email: projectForm.elements.email.value.trim(),
      phone: projectForm.elements.phone.value.trim(),
      company: projectForm.elements.company.value.trim(),
      projectType: projectForm.elements.projectType.value,
      services: selectedServices.map((s) => s.value),
      selectedPackage: projectForm.elements.selectedPackage ? projectForm.elements.selectedPackage.value.trim() : "",
      description: projectForm.elements.description.value.trim(),
      budget: projectForm.elements.budget.value.trim(),
      timeline: projectForm.elements.timeline.value,
      references: referenceLinks
    };

    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Submission failed (${res.status})`);
      submissionState.style.background = "#e9f4c4";
      submissionState.style.color = "#273409";
      submissionState.style.borderLeftColor = "#788f27";
      submissionState.innerHTML = `<strong>Enquiry received — Reference ${data.enquiry.refCode}.</strong><span>Our studio producer will review your brief and post a quotation in the <a href="client-portal.html" style="text-decoration:underline;font-weight:700">Client Portal</a>.</span>`;
      submissionState.hidden = false;
      submissionState.focus();
      projectForm.reset();
    } catch (err) {
      submissionState.style.background = "#f7e9e4";
      submissionState.style.color = "#6f3128";
      submissionState.style.borderLeftColor = "var(--coral)";
      submissionState.replaceChildren();
      const errTitle = document.createElement("strong");
      errTitle.textContent = "Unable to reach studio API.";
      const errSpan = document.createElement("span");
      errSpan.textContent = err.message || "Start the backend server (npm start) to submit and track enquiries.";
      submissionState.append(errTitle, errSpan);
      submissionState.hidden = false;
      submissionState.focus();
    }
  });

  references.addEventListener("input", () => references.setCustomValidity(""));
}

const portfolioFilters = document.querySelectorAll("[data-portfolio-filter]");
const portfolioItems = document.querySelectorAll("[data-portfolio-category]");

portfolioFilters.forEach((button) => {
  button.addEventListener("click", () => {
    const selectedCategory = button.dataset.portfolioFilter;
    portfolioFilters.forEach((filter) => {
      filter.setAttribute("aria-pressed", String(filter === button));
    });
    portfolioItems.forEach((item) => {
      item.hidden = selectedCategory !== "all" && item.dataset.portfolioCategory !== selectedCategory;
    });
  });
});
