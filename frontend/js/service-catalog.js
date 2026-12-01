// Centralized editable service catalog for LAST ONE STUDIO (INR pricing).
// Update starting prices, deliverables, timelines, and inclusions here.

export const SERVICE_CATEGORIES = [
  { id: "video-editing", label: "Video Editing", code: "A" },
  { id: "ads-management", label: "Ads Management", code: "B" },
  { id: "ad-production", label: "Ad Shoot & Production", code: "C" },
  { id: "video-shoot", label: "Video Shoot", code: "D" },
  { id: "photography", label: "Photography", code: "E" },
  { id: "social-media", label: "Social Media Management", code: "F" },
  { id: "more-creative", label: "More Creative Services", code: "G" }
];

export const SERVICE_ITEMS = [
  // CATEGORY A: VIDEO EDITING
  {
    id: "reels-editing",
    categoryId: "video-editing",
    categoryLabel: "Video Editing",
    pricingGroup: "individual",
    popular: true,
    name: "Instagram Reels Editing",
    shortDescription: "High-retention vertical edits with rhythmic cuts, sound design, and crisp captions.",
    startingPriceInr: 999,
    unitLabel: "per video",
    priceLabel: "Starting at ₹999 / video",
    deliverables: ["1 edited 9:16 Reel (up to 60s)", "Synced music & SFX", "Clean subtitles / captions"],
    duration: "Up to 60 seconds",
    timeline: "2–3 business days",
    revisions: "2 rounds of revisions",
    included: ["Cut, pacing, color balance, basic motion titles, audio mix"],
    excluded: ["Raw footage shooting, 3D VFX, custom character animation"],
    notes: "Client provides raw rushes and brand font/logo guidelines.",
    enquiryType: "video-editing",
    serviceValue: "Video editing and post production",
    image: "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=1000&q=80"
  },
  {
    id: "youtube-editing",
    categoryId: "video-editing",
    categoryLabel: "Video Editing",
    pricingGroup: "individual",
    popular: true,
    name: "YouTube Video Editing",
    shortDescription: "Long-form narrative pacing, retention hooks, B-roll layering, and audio mastering.",
    startingPriceInr: 2999,
    unitLabel: "per video",
    priceLabel: "Starting at ₹2,999 / video",
    deliverables: ["1 edited 16:9 YouTube master (8–15 min)", "B-roll & lower-thirds", "Loudness-normalized audio"],
    duration: "8–15 minutes",
    timeline: "3–5 business days",
    revisions: "2 rounds of revisions",
    included: ["Story assembly, motion callouts, color grade, music & SFX"],
    excluded: ["Custom thumbnail design (available as add-on), filming"],
    notes: "Longer documentaries or multi-cam podcasts quoted by runtime.",
    enquiryType: "video-editing",
    serviceValue: "Video editing and post production",
    image: "https://images.unsplash.com/photo-1536240478700-b869070f9279?auto=format&fit=crop&w=1000&q=80"
  },
  {
    id: "reels-12-package",
    categoryId: "video-editing",
    categoryLabel: "Video Editing",
    pricingGroup: "monthly",
    popular: true,
    name: "12 Reels Editing Package",
    shortDescription: "Consistent monthly batch of 12 vertical reels edited for creators and active brands.",
    startingPriceInr: 9999,
    unitLabel: "per 12 reels",
    priceLabel: "Starting at ₹9,999 / package",
    deliverables: ["12 edited 9:16 Reels", "Consistent brand typography & color", "Batch delivery schedule"],
    duration: "Up to 60s each",
    timeline: "Weekly batch delivery",
    revisions: "2 rounds per reel",
    included: ["Editing, captions, sound design, color grading, export optimization"],
    excluded: ["On-location filming, social media posting"],
    notes: "Save over single-reel pricing when committing to a 12-reel batch.",
    enquiryType: "video-editing",
    serviceValue: "Video editing and post production",
    image: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1000&q=80"
  },
  {
    id: "commercial-film-editing",
    categoryId: "video-editing",
    categoryLabel: "Video Editing",
    pricingGroup: "custom",
    popular: false,
    name: "Short Film, Commercial & Cinematic Editing",
    shortDescription: "Offline/online editing, DaVinci color grading, and After Effects motion graphics.",
    startingPriceInr: 4999,
    unitLabel: "per project",
    priceLabel: "Starting at ₹4,999 / project",
    deliverables: ["Master cut + aspect-ratio cutdowns", "Cinematic color grade", "Motion graphics & sound mix"],
    duration: "Project-dependent",
    timeline: "5–10 business days",
    revisions: "2–3 structured review rounds",
    included: ["Editorial cut, color grading, title graphics, stereo sound polish"],
    excluded: ["Heavy CGI/VFX compositing, original score composition"],
    notes: "Includes Short Film Editing, Commercial Editing, Color Grading & Motion Graphics.",
    enquiryType: "video-editing",
    serviceValue: "Color grading, VFX, motion graphics or sound",
    image: "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1000&q=80"
  },

  // CATEGORY B: ADS MANAGEMENT
  {
    id: "ads-management",
    categoryId: "ads-management",
    categoryLabel: "Ads Management",
    pricingGroup: "monthly",
    popular: true,
    name: "Meta & Google Ads Management",
    shortDescription: "Full-funnel Instagram, Facebook, Google Search & YouTube ad setup and optimization.",
    startingPriceInr: 4999,
    unitLabel: "per month",
    priceLabel: "Starting at ₹4,999 / month",
    deliverables: ["Campaign architecture & pixel/conversion setup", "Audience testing & weekly optimization", "Monthly ROAS & CPL report"],
    duration: "Monthly retainer",
    timeline: "Launch within 4–5 business days",
    revisions: "Weekly optimization cycles",
    included: ["Meta Ads, Instagram/Facebook Ads, Google Search, YouTube Ads, copy & targeting"],
    excluded: ["Ad spend paid directly to Meta/Google; custom video/photo shoot production"],
    notes: "Advertising platform spend is NOT included in our service fee. Clients pay ad budgets directly to Meta/Google.",
    enquiryType: "digital-marketing",
    serviceValue: "Meta Ads",
    image: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1000&q=80"
  },

  // CATEGORY C: ADVERTISEMENT SHOOT & PRODUCTION
  {
    id: "ad-production-basic",
    categoryId: "ad-production",
    categoryLabel: "Ad Shoot & Production",
    pricingGroup: "individual",
    popular: true,
    name: "Advertisement Shoot & Commercial Production",
    shortDescription: "Concept-to-finish product ads, brand commercial films, fashion spots, and social ad films.",
    startingPriceInr: 14999,
    unitLabel: "per project",
    priceLabel: "Starting at ₹14,999 / project",
    deliverables: ["Concept & shot list", "1-day studio/on-location ad shoot", "1 hero commercial edit + 2 social cutdowns"],
    duration: "15–60 second commercial",
    timeline: "7–14 business days",
    revisions: "2 rounds of post-production revisions",
    included: ["Direction, camera & lighting crew, product/brand shoot, editing & color grade"],
    excluded: ["Actor/model fees, special location permits, custom props, travel & accommodation"],
    notes: "Actor fees, special locations, props, travel and additional production requirements may cost extra.",
    enquiryType: "commercial-advertisement",
    serviceValue: "Commercial and advertising production",
    image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1000&q=80"
  },

  // CATEGORY D: VIDEO SHOOT
  {
    id: "video-shoot-half",
    categoryId: "video-shoot",
    categoryLabel: "Video Shoot",
    pricingGroup: "individual",
    popular: true,
    name: "Half-Day Professional Video Shoot",
    shortDescription: "Up to 4 hours of cinema-camera coverage for personal branding, YouTube, interviews, or promos.",
    startingPriceInr: 7999,
    unitLabel: "per session",
    priceLabel: "Starting at ₹7,999 / half-day",
    deliverables: ["Up to 4 hours shoot coverage", "Cinema camera + wireless audio + key lighting", "Raw footage transfer"],
    duration: "4 hours on set",
    timeline: "Scheduled within 3–5 days",
    revisions: "N/A (raw capture; edit add-on available)",
    included: ["Cinematographer, camera & lens kit, basic audio & lighting setup"],
    excluded: ["Studio rental, travel outside city limits, post-production editing"],
    notes: "Ideal for founders, creators, YouTube episodes, and executive interviews.",
    enquiryType: "videography",
    serviceValue: "Videography",
    image: "https://images.unsplash.com/photo-1492619375914-88005aa9e8fb?auto=format&fit=crop&w=1000&q=80"
  },
  {
    id: "video-shoot-full",
    categoryId: "video-shoot",
    categoryLabel: "Video Shoot",
    pricingGroup: "individual",
    popular: false,
    name: "Full-Day Professional Video Shoot",
    shortDescription: "Up to 8 hours of multi-setup production for corporate films, events, and brand campaigns.",
    startingPriceInr: 13999,
    unitLabel: "per day",
    priceLabel: "Starting at ₹13,999 / full-day",
    deliverables: ["Up to 8 hours shoot coverage", "Multi-location / multi-setup lighting", "Organized rushes delivery"],
    duration: "8 hours on set",
    timeline: "Scheduled within 3–7 days",
    revisions: "N/A (raw capture; edit add-on available)",
    included: ["Camera operator, lighting setup, wireless mics, gimbal/tripod rigging"],
    excluded: ["Location fees, drone permits, talent/actors, editing"],
    notes: "Pair with Video Editing packages for end-to-end delivery.",
    enquiryType: "videography",
    serviceValue: "Videography",
    image: "https://images.unsplash.com/photo-1518676590629-3dcbd9c5a5c9?auto=format&fit=crop&w=1000&q=80"
  },

  // CATEGORY E: PHOTOGRAPHY
  {
    id: "photography-session",
    categoryId: "photography",
    categoryLabel: "Photography",
    pricingGroup: "individual",
    popular: true,
    name: "Photography Session (Brand, Product & Portrait)",
    shortDescription: "Personal, fashion, product, corporate, brand, and model portfolio photography.",
    startingPriceInr: 4999,
    unitLabel: "per session",
    priceLabel: "Starting at ₹4,999 / session",
    deliverables: ["2–3 hour guided shoot", "15–20 color-corrected & retouched high-res stills", "Web + print exports"],
    duration: "2–3 hours",
    timeline: "3–5 business days after shoot",
    revisions: "1 round of retouching adjustments",
    included: ["Photographer, lighting kit, tethering/framing, color & skin/product retouching"],
    excluded: ["Studio space rental, wardrobe stylist, set props, travel"],
    notes: "Covers personal, fashion, product, corporate, and model portfolio shoots.",
    enquiryType: "photography",
    serviceValue: "Photography",
    image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1000&q=80"
  },

  // CATEGORY F: SOCIAL MEDIA MANAGEMENT
  {
    id: "social-media-monthly",
    categoryId: "social-media",
    categoryLabel: "Social Media Management",
    pricingGroup: "monthly",
    popular: true,
    name: "Monthly Social Media Management",
    shortDescription: "Instagram & Facebook management, content strategy, reels planning, publishing, and reporting.",
    startingPriceInr: 9999,
    unitLabel: "per month",
    priceLabel: "Starting at ₹9,999 / month",
    deliverables: ["Monthly content calendar & reels scripts", "12–16 scheduled posts/carousels/reels", "Monthly performance report"],
    duration: "Monthly retainer",
    timeline: "Ongoing monthly cycle",
    revisions: "2 rounds on monthly content calendar",
    included: ["Strategy, caption copywriting, scheduling, hashtag/trend planning, analytics"],
    excluded: ["On-site video shoots, paid Meta Ads spend"],
    notes: "Combine with 12 Reels Editing or Monthly Shoot for a full-stack content engine.",
    enquiryType: "social-media-management",
    serviceValue: "Social media management",
    image: "https://images.unsplash.com/photo-1611162617474-5b21e879e113?auto=format&fit=crop&w=1000&q=80"
  },

  // COMBINED PACKAGE
  {
    id: "growth-studio-combo",
    categoryId: "social-media",
    categoryLabel: "Combined Package",
    pricingGroup: "combined",
    popular: false,
    name: "Brand Growth Studio Retainer (Shoot + Edit + Ads)",
    shortDescription: "Combined monthly package: Half-day shoot, 12 Reels, social management, and Meta Ads setup.",
    startingPriceInr: 29999,
    unitLabel: "per month",
    priceLabel: "Starting at ₹29,999 / month",
    deliverables: ["1 half-day monthly shoot", "12 edited Reels + 4 static creatives", "Social management + Meta Ads optimization"],
    duration: "Monthly retainer",
    timeline: "Kickoff within 5 business days",
    revisions: "2 rounds per deliverable batch",
    included: ["Capture, editing, calendar planning, publishing, ad campaign management"],
    excluded: ["Paid ad spend, studio rental, external talent/models"],
    notes: "Built for D2C brands, creators, and businesses scaling consistently.",
    enquiryType: "social-media-management",
    serviceValue: "Content strategy and production",
    image: "https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=1000&q=80"
  },

  // CATEGORY G: MORE CREATIVE SERVICES (CUSTOM QUOTATION)
  {
    id: "film-and-music-production",
    categoryId: "more-creative",
    categoryLabel: "More Creative Services",
    pricingGroup: "custom",
    popular: false,
    name: "Film Production, Short Films, Music Videos & Documentaries",
    shortDescription: "End-to-end narrative and non-fiction filmmaking from script and casting to theatrical finish.",
    startingPriceInr: null,
    unitLabel: "custom quote",
    priceLabel: "Custom Quotation",
    deliverables: ["Script & creative treatment", "Full crew, direction & cinematography", "Edit, color grade & sound mix"],
    duration: "Custom schedule",
    timeline: "Quoted per script & shoot days",
    revisions: "Structured offline/online cut reviews",
    included: ["Producer-led pre-production, production, and post-production supervision"],
    excluded: ["Third-party licensing, festival fees, location permits"],
    notes: "Request a tailored production breakdown via Start a Project.",
    enquiryType: "film-production",
    serviceValue: "Feature film production",
    image: "https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=1000&q=80"
  },
  {
    id: "brand-design-youtube",
    categoryId: "more-creative",
    categoryLabel: "More Creative Services",
    pricingGroup: "custom",
    popular: false,
    name: "Brand Identity, Graphic Design, Thumbnails & YouTube Growth",
    shortDescription: "Visual identity systems, high-CTR thumbnails, personal branding, and channel management.",
    startingPriceInr: 3999,
    unitLabel: "per pack / custom",
    priceLabel: "Starting at ₹3,999",
    deliverables: ["Brand identity / design pack or channel audit", "Source files & export kit", "Content & growth roadmap"],
    duration: "Project or monthly",
    timeline: "3–7 business days",
    revisions: "2 rounds of design revisions",
    included: ["Brand Identity, Graphic Design, Thumbnail Design, YouTube & Personal Branding"],
    excluded: ["Print manufacturing, paid media spend"],
    notes: "Available standalone or bundled with video editing and ads.",
    enquiryType: "digital-marketing",
    serviceValue: "Brand identity and graphic design",
    image: "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=1000&q=80"
  }
];

export const PACKAGE_BUILDER_ITEMS = [
  { id: "reels-editing", label: "Instagram Reels Editing", unitPriceInr: 999, unit: "reel", defaultQty: 10, maxQty: 60, serviceValue: "Video editing and post production" },
  { id: "youtube-editing", label: "YouTube Video Editing", unitPriceInr: 2999, unit: "video", defaultQty: 2, maxQty: 20, serviceValue: "Video editing and post production" },
  { id: "ad-production-basic", label: "Advertisement Shoot & Production", unitPriceInr: 14999, unit: "project", defaultQty: 1, maxQty: 5, serviceValue: "Commercial and advertising production" },
  { id: "video-shoot-half", label: "Half-Day Video Shoot", unitPriceInr: 7999, unit: "session", defaultQty: 1, maxQty: 10, serviceValue: "Videography" },
  { id: "video-shoot-full", label: "Full-Day Video Shoot", unitPriceInr: 13999, unit: "day", defaultQty: 1, maxQty: 10, serviceValue: "Videography" },
  { id: "photography-session", label: "Photography Session", unitPriceInr: 4999, unit: "session", defaultQty: 1, maxQty: 10, serviceValue: "Photography" },
  { id: "social-media-monthly", label: "Social Media Management (Monthly)", unitPriceInr: 9999, unit: "month", defaultQty: 1, maxQty: 6, serviceValue: "Social media management" },
  { id: "ads-management", label: "Meta / Google Ads Management (Monthly)", unitPriceInr: 4999, unit: "month", defaultQty: 1, maxQty: 6, serviceValue: "Meta Ads" },
  { id: "brand-design-youtube", label: "Brand Identity / Graphic & Thumbnail Pack", unitPriceInr: 3999, unit: "pack", defaultQty: 1, maxQty: 10, serviceValue: "Brand identity and graphic design" }
];

export const FAQ_ITEMS = [
  {
    q: "Why do prices say 'Starting at' instead of fixed rates?",
    a: "Every production has unique creative scope, shoot complexity, runtime, and turnaround requirements. Published starting prices give you a clear baseline, and we confirm a tailored quotation after reviewing your brief."
  },
  {
    q: "Is Meta or Google advertising budget included in Ads Management?",
    a: "No. Our ₹4,999/month starting fee covers campaign strategy, setup, creative testing, and optimization. Your advertising spend is paid directly to Meta or Google from your own ad account."
  },
  {
    q: "What additional costs can apply to Advertisement or Video Shoots?",
    a: "Actor/model casting fees, studio or special location rentals, custom set props, permits, and outstation travel/accommodation are billed separately at actuals or quoted upfront in your production breakdown."
  },
  {
    q: "How many revisions are included?",
    a: "Most editing, design, and commercial packages include 2 structured revision rounds. Additional rounds or major scope changes after picture lock are quoted transparently."
  },
  {
    q: "Can I combine multiple services into one monthly or custom package?",
    a: "Yes. Use the Package Builder on the homepage to combine reels editing, shoots, photography, social media management, and ads management, then send the combined brief directly to our producers."
  }
];

export function formatInr(amount) {
  return `₹${Number(amount).toLocaleString("en-IN")}`;
}
