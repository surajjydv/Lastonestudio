const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".primary-nav");
const siteHeader = document.querySelector(".site-header");

import("./support-chat.js").catch((error) => {
  console.error("Unable to load the studio support chat.", error);
});

if (siteHeader) {
  const marquee = document.createElement("div");
  marquee.className = "site-marquee";
  marquee.setAttribute("aria-hidden", "true");
  marquee.innerHTML = `
    <div class="site-marquee-track">
      ${Array.from({ length: 2 }, () => `
        <div class="site-marquee-group">
          <span>FILM PRODUCTION</span><b>✳</b>
          <span>COMMERCIALS</span><b>✳</b>
          <span>VIDEO EDITING</span><b>✳</b>
          <span>PHOTOGRAPHY</span><b>✳</b>
          <span>DIGITAL CREATIVE</span><b>✳</b>
        </div>
      `).join("")}
    </div>
  `;
  siteHeader.before(marquee);
}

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

const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.08, rootMargin: "0px 0px -32px 0px" });

const revealSelector = [
  ".reveal",
  "main section:not(.hero):not(.production-hero):not(.project-hero):not(.pr-hero):not(.portal-hero):not(.campaign-detail-hero):not(.service-detail-hero) .wrap > *",
  "main .agency-benefit-grid > *",
  "main .agency-pillar-grid > *",
  "main .process-grid > *",
  "main .pathway-grid > *",
  "main .work-grid > *",
  "main .pr-command-list > li",
  "main #campaign-pricing-grid > *",
  "main #campaign-addon-pricing-grid > *"
].join(", ");

function registerRevealTargets(root) {
  const targets = [];
  if (root instanceof Element && root.matches(revealSelector)) targets.push(root);
  if (root.querySelectorAll) targets.push(...root.querySelectorAll(revealSelector));

  targets.forEach((element) => {
    if (element.dataset.revealReady) return;
    const siblingIndex = Array.from(element.parentElement.children).indexOf(element);
    element.classList.add("reveal");
    element.style.setProperty("--reveal-delay", `${Math.min(siblingIndex, 4) * 70}ms`);
    element.dataset.revealReady = "true";
    revealObserver.observe(element);
  });
}

registerRevealTargets(document);

const mainContent = document.querySelector("main");
if (mainContent && "MutationObserver" in window) {
  const revealMutationObserver = new MutationObserver((records) => {
    records.forEach((record) => {
      record.addedNodes.forEach((node) => {
        if (node instanceof Element) registerRevealTargets(node);
      });
    });
  });
  revealMutationObserver.observe(mainContent, { childList: true, subtree: true });
}

document.querySelector("#year").textContent = new Date().getFullYear();

function getCurrentPageTarget() {
  const path = window.location.pathname || "/";
  return `${path}${window.location.search}${window.location.hash}`;
}

function getLoginHref(role, target, switchAccount = false) {
  const params = new URLSearchParams({ role, redirect: target });
  if (switchAccount) params.set("switch", "1");
  return `/login?${params.toString()}`;
}

function saveFormDraft(key, form) {
  const controls = Array.from(form.elements).filter((control) => control.name);
  const draft = controls.map((control, index) => ({
    index,
    name: control.name,
    value: control.value,
    checked: Boolean(control.checked),
    type: control.type
  }));
  try {
    sessionStorage.setItem(key, JSON.stringify(draft));
    return true;
  } catch (error) {
    console.error(`Unable to preserve ${key} before sign-in.`, error);
    return false;
  }
}

function restoreFormDraft(key, form) {
  try {
    const serialized = sessionStorage.getItem(key);
    if (!serialized) return "missing";
    const draft = JSON.parse(serialized);
    if (!Array.isArray(draft)) throw new Error("Saved form data has an invalid format.");
    const controls = Array.from(form.elements).filter((control) => control.name);
    for (const entry of draft) {
      const control = controls[entry.index];
      if (!control || control.name !== entry.name) continue;
      if (entry.type === "checkbox" || entry.type === "radio") control.checked = Boolean(entry.checked);
      else control.value = String(entry.value ?? "");
    }
    sessionStorage.removeItem(key);
    return "restored";
  } catch (error) {
    console.error(`Unable to restore ${key}.`, error);
    return "failed";
  }
}

function getSingleServiceEnquiryHref() {
  if (!/^\/start-project(?:\.html)?$/i.test(window.location.pathname)) return "";
  const currentParams = new URLSearchParams(window.location.search);
  if (/^custom package:/i.test(currentParams.get("pkg") || "")) return "";

  const serviceIdsByValue = {
    "feature film production": "film-and-music-production",
    "short film production": "film-and-music-production",
    "documentary production": "film-and-music-production",
    "music video production": "film-and-music-production",
    "corporate film production": "film-and-music-production",
    "web and digital content": "film-and-music-production",
    "commercial and advertising production": "ad-production-basic",
    "promotional video": "ad-production-basic",
    photography: "photography-session",
    videography: "video-shoot-half",
    "video editing and post production": "commercial-film-editing",
    "color grading, vfx, motion graphics or sound": "commercial-film-editing",
    "social media management": "social-media-monthly",
    "instagram and youtube management": "social-media-monthly",
    "meta ads": "ads-management",
    "google ads": "ads-management",
    "content strategy and production": "growth-studio-combo",
    "brand identity and graphic design": "brand-design-youtube",
    "lead generation campaign": "brand-campaign-run",
    "political campaign and voter outreach": "political-campaign-run",
    "political leader digital branding": "political-leader-branding",
    "political campaign video production": "political-campaign-video-production",
    "political social media management": "political-social-media-management",
    "pr and media relations": "pr-media-relations",
    "personal branding and profile optimization": "personal-branding",
    "public figure digital positioning": "personal-branding",
    "brand and product growth": "product-growth-campaign",
    "e-commerce marketing": "product-growth-campaign",
    "campaign website and landing page development": "political-campaign-run",
    "campaign performance and analytics reporting": "political-campaign-run",
    "influencer and creator marketing": "influencer-creator-marketing",
    "community management": "social-media-monthly"
  };
  const serviceValues = (currentParams.get("services") || "")
    .split(",")
    .map((service) => service.trim().toLowerCase())
    .filter(Boolean);
  if (serviceValues.length > 1) return "";

  const serviceId = serviceIdsByValue[serviceValues[0]] || ({
    "film-production": "film-and-music-production",
    "commercial-advertisement": "ad-production-basic",
    "music-video": "film-and-music-production",
    photography: "photography-session",
    videography: "video-shoot-half",
    "video-editing": "commercial-film-editing",
    "social-media-management": "social-media-monthly",
    "digital-marketing": "ads-management",
    "digital-pr": "pr-media-relations",
    "campaign-run": "brand-campaign-run",
    "political-campaign": "political-campaign-run",
    "meta-ads-performance": "ads-management",
    "brand-growth": "product-growth-campaign",
    "brand-product-growth": "product-growth-campaign",
    "content-production": "ad-production-basic",
    "influencer-marketing": "influencer-creator-marketing",
    "influencer-creator-marketing": "influencer-creator-marketing"
  })[currentParams.get("type") || ""];
  if (!serviceId) return "";

  const enquiryParams = new URLSearchParams({ item: serviceId });
  ["pkg", "estimate", "notes"].forEach((key) => {
    const value = currentParams.get(key);
    if (value) enquiryParams.set(key, value);
  });
  return `/service-enquiry?${enquiryParams.toString()}`;
}

const singleServiceEnquiryHref = getSingleServiceEnquiryHref();
if (singleServiceEnquiryHref) window.location.replace(singleServiceEnquiryHref);

const projectForm = document.querySelector("#project-enquiry-form");

if (projectForm && !singleServiceEnquiryHref) {
  const projectTypes = {
    "film-production": "Film Production",
    "commercial-advertisement": "Commercial Advertisement",
    "music-video": "Music Video",
    photography: "Photography",
    videography: "Videography",
    "video-editing": "Video Editing",
    "social-media-management": "Social Media Management",
    "digital-marketing": "Meta Ads & Performance Marketing",
    "digital-pr": "Digital PR & Personal Branding",
    "campaign-run": "Brand & Lead Generation Campaign",
    "political-campaign": "Political / Election Campaign",
    "meta-ads-performance": "Meta Ads & Performance Marketing",
    "brand-growth": "Brand & Product Growth",
    "brand-product-growth": "Brand & Product Growth",
    "content-production": "Content Production & Creative Media",
    "influencer-marketing": "Influencer & Creator Marketing",
    "influencer-creator-marketing": "Influencer & Creator Marketing",
    other: "Other / Custom Project"
  };
  const queryParams = new URLSearchParams(window.location.search);
  const requestedType = queryParams.get("type");
  const mappedProjectType = requestedType && Object.prototype.hasOwnProperty.call(projectTypes, requestedType)
    ? projectTypes[requestedType]
    : null;
  if (mappedProjectType || Object.values(projectTypes).includes(requestedType)) {
    projectForm.elements.projectType.value = mappedProjectType || requestedType;
  }

  const serviceChoices = projectForm.querySelectorAll('input[name="services"]');
  const complianceField = projectForm.querySelector("#political-compliance-field");
  const complianceChoice = projectForm.elements.politicalCompliance;
  const politicalLocationField = projectForm.querySelector("#political-location-field");
  const politicalConstituency = projectForm.elements.politicalConstituency;
  const isPoliticalRequest = () =>
    projectForm.elements.projectType.value === "Political / Election Campaign" ||
    [...serviceChoices].some((service) =>
      service.checked &&
      [
        "Political campaign and voter outreach",
        "Political leader digital branding",
        "Political campaign video production",
        "Political social media management",
        "Political ad authorization and certification support"
      ].includes(service.value)
    );
  const updatePoliticalCompliance = () => {
    if (!complianceField || !complianceChoice) return;
    const required = isPoliticalRequest();
    complianceField.hidden = !required;
    complianceChoice.required = required;
    politicalLocationField.hidden = !required;
    politicalConstituency.required = required;
    if (!required) complianceChoice.checked = false;
  };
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

  const draftStatus = restoreFormDraft("project-enquiry-draft", projectForm);
  const serviceError = document.querySelector("#services-error");
  const references = projectForm.elements.references;
  const submissionState = document.querySelector("#submission-state");
  const accessState = document.querySelector("#project-auth-state");

  updatePoliticalCompliance();
  if (draftStatus === "failed") {
    submissionState.hidden = false;
    submissionState.textContent = "Your saved brief could not be restored. Please review the form before submitting.";
  }
  projectForm.elements.projectType.addEventListener("change", updatePoliticalCompliance);
  serviceChoices.forEach((choice) => {
    choice.addEventListener("change", () => {
      if ([...serviceChoices].some((service) => service.checked)) {
        serviceError.textContent = "";
        projectForm.querySelector(".project-services").removeAttribute("aria-invalid");
      }
      updatePoliticalCompliance();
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
    if (isPoliticalRequest() && !complianceChoice.checked) {
      complianceChoice.setCustomValidity("Confirm the political campaign compliance requirements to continue.");
      complianceChoice.reportValidity();
      complianceChoice.focus();
      return;
    }
    complianceChoice?.setCustomValidity("");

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
      description: `${projectForm.elements.description.value.trim()}${isPoliticalRequest() ? `\n\nConstituency/district: ${politicalConstituency.value.trim()}\n\nPolitical campaign compliance: Client confirmed applicable Meta authorization/disclaimers, ECI/MCMC requirements and transparent campaign expenditure records.` : ""}`,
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
      if (!res.ok) {
        const error = new Error(data.error || `Submission failed (${res.status})`);
        error.status = res.status;
        throw error;
      }
      import("./portal-common.js")
        .then(({ sendFormSubmitNotification }) => sendFormSubmitNotification(payload, data.enquiry.refCode))
        .catch(() => {});
      submissionState.style.background = "#e9f4c4";
      submissionState.style.color = "#273409";
      submissionState.style.borderLeftColor = "#788f27";
      submissionState.innerHTML = `<strong>Enquiry received — Reference ${data.enquiry.refCode}.</strong><span>Our studio producer will review your brief and post a quotation in the <a href="/client-portal" style="text-decoration:underline;font-weight:700">Client Portal</a>.</span>`;
      submissionState.hidden = false;
      submissionState.focus();
      projectForm.reset();
      updatePoliticalCompliance();
    } catch (err) {
      if (err.status === 401) {
        if (saveFormDraft("project-enquiry-draft", projectForm)) {
          window.location.assign(getLoginHref("CLIENT", getCurrentPageTarget()));
          return;
        }
        submissionState.textContent = "Your sign-in expired, and this browser could not preserve the form. Copy your brief before signing in again.";
        submissionState.hidden = false;
        submissionState.focus();
        return;
      }
      if (err.status === 403) {
        accessState.hidden = false;
        accessState.replaceChildren();
        const message = document.createElement("p");
        message.textContent = "A Client / Brand account is required to send a project enquiry.";
        const switchLink = document.createElement("a");
        switchLink.href = getLoginHref("CLIENT", getCurrentPageTarget(), true);
        switchLink.textContent = "Sign in with a client account";
        accessState.append(message, switchLink);
        return;
      }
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

  async function checkProjectAccount() {
    accessState.hidden = false;
    try {
      const response = await fetch("/api/auth/me", { credentials: "same-origin" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Account check failed (${response.status})`);
      if (!data.user) {
        window.location.replace(getLoginHref("CLIENT", getCurrentPageTarget()));
        return;
      }
      if (data.user.role !== "CLIENT") {
        accessState.replaceChildren();
        const message = document.createElement("p");
        message.textContent = "A Client / Brand account is required to send a project enquiry.";
        const switchLink = document.createElement("a");
        switchLink.href = getLoginHref("CLIENT", getCurrentPageTarget(), true);
        switchLink.textContent = "Sign in with a client account";
        accessState.append(message, switchLink);
        return;
      }
      if (!projectForm.elements.fullName.value.trim()) projectForm.elements.fullName.value = data.user.name;
      projectForm.elements.email.value = data.user.email;
      projectForm.elements.email.readOnly = true;
      accessState.hidden = true;
      projectForm.hidden = false;
    } catch (error) {
      accessState.textContent = `Unable to verify your account: ${error.message}. Please reload this page to try again.`;
      console.error("Project enquiry account check failed.", error);
    }
  }

  checkProjectAccount();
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

// Auto-load interactive iOS Liquid Glass effect site-wide
if (!document.querySelector('script[src="js/liquid-glass.js"]')) {
  const lgScript = document.createElement("script");
  lgScript.src = "js/liquid-glass.js";
  lgScript.defer = true;
  document.body.appendChild(lgScript);
}
// Auto-load blurred 3D scroll background site-wide (100% homepage match)
if (!document.querySelector('script[src="js/scroll-3d-bg.js"]')) {
  const bgScript = document.createElement("script");
  bgScript.src = "js/scroll-3d-bg.js";
  bgScript.defer = true;
  document.body.appendChild(bgScript);
}

// Hide login links and bypass /login redirects once the visitor is signed in.
if (!document.body.classList.contains("auth-only-page")) {
  fetch("/api/auth/me", { credentials: "same-origin" })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      const user = data?.user;
      if (!user) return;
      const dashboardHref = user.role === "CLIENT"
        ? "/client-portal"
        : user.role === "OWNER"
          ? "/admin-dashboard"
          : ["ADMIN", "PM", "MENTOR"].includes(user.role)
            ? "/studio-pm"
            : "/student-portal";
      const dashboardLabel = user.role === "CLIENT"
        ? "Client Portal"
        : user.role === "OWNER"
          ? "Admin Dashboard"
          : ["ADMIN", "PM", "MENTOR"].includes(user.role)
            ? "Studio PM Hub"
            : "Student Portal";

      document.querySelectorAll(".nav-dropdown-panel").forEach((dropdown) => {
        if (!dropdown.querySelector('a[href="/profile"]')) {
          const profileLink = document.createElement("a");
          profileLink.href = "/profile";
          profileLink.textContent = "My Profile";
          dropdown.prepend(profileLink);
        }
      });

      document.querySelectorAll('a[href="/login"], a[href^="/login?"]').forEach((link) => {
        const dropdown = link.closest(".nav-dropdown-panel");
        if (dropdown) {
          if (dropdown.querySelector(`a[href="${dashboardHref}"]`)) {
            link.hidden = true;
          } else {
            link.href = dashboardHref;
            link.textContent = dashboardLabel;
          }
          return;
        }
        try {
          const url = new URL(link.getAttribute("href"), window.location.origin);
          const redirect = url.searchParams.get("redirect");
          if (redirect && !url.searchParams.get("switch")) {
            const target = new URL(redirect.startsWith("/") ? redirect : `/${redirect}`, window.location.origin);
            if (target.origin === window.location.origin) {
              link.href = `${target.pathname}${target.search}${target.hash}`;
              return;
            }
          }
        } catch {
          // Leave malformed href untouched.
        }
        if (link.closest(".site-footer")) {
          link.hidden = true;
        } else {
          link.href = dashboardHref;
        }
      });
    })
    .catch(() => {
      // Keep default links when offline or auth check fails.
    });
}
