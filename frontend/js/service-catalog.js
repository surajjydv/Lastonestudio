// Centralized editable service catalog for LAST ONE STUDIO (INR pricing).
// Update starting prices, deliverables, timelines, and inclusions here.

export const SERVICE_CATEGORIES = [
  { id: "video-editing", label: "Video Editing", code: "A" },
  { id: "ads-management", label: "Ads Management", code: "B" },
  { id: "ad-production", label: "Ad Shoot & Production", code: "C" },
  { id: "video-shoot", label: "Video Shoot", code: "D" },
  { id: "photography", label: "Photography", code: "E" },
  { id: "social-media", label: "Social Media Management", code: "F" },
  { id: "more-creative", label: "More Creative Services", code: "G" },
  { id: "political-campaigns", label: "Campaigns & Political Runs", code: "H" }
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
    shortDescription: "Meta (Facebook and Instagram) and Google Ads management, including lead-generation campaigns and performance reporting.",
    startingPriceInr: 10000,
    unitLabel: "per month",
    priceLabel: "Starting at ₹10,000 / month",
    deliverables: ["Campaign setup for agreed objectives", "Audience and creative optimization", "Performance reporting for agreed metrics"],
    duration: "Monthly retainer",
    timeline: "Launch within 4–5 business days",
    revisions: "Weekly optimization cycles",
    included: ["Meta Ads, Instagram/Facebook Ads, Google Search, YouTube Ads, copy & targeting"],
    excluded: ["Ad spend paid directly to Meta/Google; custom video/photo shoot production"],
    notes: "Advertising platform spend is NOT included in our service fee. Clients pay ad budgets directly to Meta/Google.",
    optionalAddOns: ["Facebook/Instagram lead-generation setup", "Conversion tracking configuration", "Landing-page review", "Campaign creative production"],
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
    name: "Promotional Video & Advertisement Production",
    shortDescription: "Promotional videos, product advertisements, brand films and social ad creative produced to an agreed brief.",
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
    optionalAddOns: ["Additional cutdowns or aspect ratios", "Talent or creator sourcing", "Location, props and travel coordination"],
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
    shortDescription: "Instagram and Facebook strategy, content planning, publishing and reporting for brands, creators and public figures.",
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
    optionalAddOns: ["On-site video or photo shoot", "Paid Meta advertising management", "Additional social channels"],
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
    name: "Brand Identity, Personal Branding & YouTube Creative",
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
    optionalAddOns: ["Personal brand positioning", "Profile and channel optimization", "Monthly content production"],
    enquiryType: "digital-pr",
    serviceValue: "Brand identity and graphic design",
    image: "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=1000&q=80"
  },
  {
    id: "product-growth-campaign",
    categoryId: "more-creative",
    categoryLabel: "Brand & Product Growth",
    pricingGroup: "custom",
    popular: false,
    name: "Product Launch & Brand Growth Campaign",
    shortDescription: "Campaign strategy and creative support for product launches, e-commerce promotion and brand awareness.",
    startingPriceInr: null,
    unitLabel: "custom quote",
    priceLabel: "Custom quotation",
    deliverables: ["Scope and channel plan confirmed after discovery"],
    duration: "Project or monthly",
    timeline: "Scoped to the campaign",
    revisions: "Confirmed in proposal",
    included: ["Brand campaign strategy, product promotion and growth consulting"],
    excluded: ["Paid media spend, third-party creator fees, production expenses not in scope"],
    notes: "Final scope, channels and deliverables are agreed in a written proposal.",
    optionalAddOns: ["Product photography or promotional video", "Meta or Google media management", "Creator collaboration coordination"],
    enquiryType: "brand-growth",
    serviceValue: "Brand and product growth",
    image: "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=1000&q=80"
  },
  {
    id: "influencer-creator-marketing",
    categoryId: "more-creative",
    categoryLabel: "Influencer & Creator Marketing",
    pricingGroup: "custom",
    popular: false,
    name: "Influencer & Creator Campaign Management",
    shortDescription: "Creator discovery, collaboration coordination and campaign review shaped around your brief.",
    startingPriceInr: null,
    unitLabel: "custom quote",
    priceLabel: "Custom quotation",
    deliverables: ["Creator shortlist and campaign scope confirmed after discovery"],
    duration: "Campaign-dependent",
    timeline: "Confirmed after creator availability review",
    revisions: "Per approved brief",
    included: ["Creator discovery, collaboration and sponsored-content coordination"],
    excluded: ["Creator/influencer fees, paid media spend, travel and production expenses not in scope"],
    notes: "Creator availability, rates, audience fit and deliverables are reviewed before booking.",
    optionalAddOns: ["Sponsored-content production", "Usage-rights coordination", "Paid media amplification"],
    enquiryType: "influencer-marketing",
    serviceValue: "Influencer and creator marketing",
    image: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1000&q=80"
  },

  // CATEGORY H: CAMPAIGNS & POLITICAL RUNS
  {
    id: "pr-media-relations",
    categoryId: "political-campaigns",
    categoryLabel: "PR & Media Relations",
    pricingGroup: "monthly",
    popular: true,
    name: "Public Relations & Reputation Management",
    shortDescription: "Digital PR, personal and public-figure positioning, media materials, reputation support and response planning.",
    startingPriceInr: 15000,
    unitLabel: "per month",
    priceLabel: "Starting at ₹15,000 / month",
    deliverables: ["Press release drafting & media kit", "Founder / leader narrative & social PR calendar", "Rapid-response reputation & perception monitoring"],
    duration: "Monthly PR retainer",
    timeline: "Onboarding within 3–5 business days",
    revisions: "Priority editorial sign-off",
    included: ["PR strategy, press copywriting, media pitching, executive/political positioning"],
    excluded: ["Paid advertorial/publication placement fees, paid ad spend, event travel"],
    notes: "Third-party media/syndication placement fees (if opted for) are billed transparently at actuals.",
    optionalAddOns: ["Personal branding and profile optimization", "Press-kit development", "Media monitoring and response support"],
    enquiryType: "digital-pr",
    serviceValue: "PR and media relations",
    image: "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1000&q=80"
  },
  {
    id: "brand-campaign-run",
    categoryId: "political-campaigns",
    categoryLabel: "Campaign Run",
    pricingGroup: "combined",
    popular: true,
    name: "Facebook & Instagram Lead-Generation Campaign",
    shortDescription: "Meta lead-generation campaigns, creative coordination and performance review for Facebook and Instagram.",
    startingPriceInr: 19999,
    unitLabel: "per month",
    priceLabel: "Starting at ₹19,999 / month",
    deliverables: ["Facebook and Instagram lead-generation setup", "Creative and conversion-path review", "Performance reporting against agreed measures"],
    duration: "Monthly campaign sprint",
    timeline: "Launch within 5–7 business days",
    revisions: "2 rounds per creative batch",
    included: ["Campaign setup, creative coordination and optimization within the agreed scope"],
    excluded: ["Advertising media spend paid directly to Meta, talent, travel and production outside the proposal"],
    notes: "Agency management fee does not include advertising spend. Clients fund media spend directly through their own authorized Meta ad account.",
    optionalAddOns: ["Additional ad creative production", "Landing-page review", "Google Ads planning", "Conversion tracking setup"],
    enquiryType: "campaign-run",
    serviceValue: "Lead generation campaign",
    image: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1000&q=80"
  },
  {
    id: "political-campaign-run",
    categoryId: "political-campaigns",
    categoryLabel: "Political Campaign",
    pricingGroup: "monthly",
    popular: true,
    name: "Political & Election Campaign Run",
    shortDescription: "Political leader positioning, campaign communication and authorized digital campaign coordination.",
    startingPriceInr: 15000,
    unitLabel: "per month",
    priceLabel: "Starting at ₹15,000 / month",
    deliverables: ["Political communication and creative scope confirmed in proposal", "Online campaign setup subject to platform authorization and eligibility", "Reporting and review cadence agreed in scope"],
    duration: "Monthly / election cycle, as scoped",
    timeline: "Confirmed after scope, account access, assets and required approvals are ready",
    revisions: "Defined in proposal",
    included: ["Candidate positioning, campaign content and approved digital coordination, as scoped"],
    excluded: ["Paid media spend, applicable certification or platform fees, travel, talent and out-of-scope production"],
    notes: "Political ads may require platform authorization/disclaimers and applicable ECI/MCMC certification. Campaign teams provide accurate advertiser details and maintain transparent expenditure records.",
    optionalAddOns: ["Political leader branding", "Campaign video production", "Political social media management", "Digital PR and media support"],
    enquiryType: "political-campaign",
    serviceValue: "Political campaign and voter outreach",
    image: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1000&q=80"
  },
  {
    id: "political-leader-branding",
    categoryId: "political-campaigns",
    categoryLabel: "Political Campaign",
    pricingGroup: "custom",
    popular: false,
    name: "Political Leader Digital Branding",
    shortDescription: "Digital positioning, profile presentation and approved campaign identity for political leaders.",
    startingPriceInr: null,
    unitLabel: "custom quote",
    priceLabel: "Custom quotation",
    deliverables: ["Leader positioning and profile brief", "Digital identity and channel scope agreed in proposal", "Approved content direction and review plan"],
    duration: "Campaign-dependent",
    timeline: "Confirmed after discovery, access and required approvals",
    revisions: "Defined in proposal",
    included: ["Digital profile and campaign identity planning, as scoped"],
    excluded: ["Advertising media spend, platform fees, field production and third-party costs not in scope"],
    notes: "Political content requires client-approved claims and materials. Applicable platform authorization, disclosures and ECI/MCMC requirements remain the campaign team's responsibility.",
    optionalAddOns: ["Campaign video production", "Political social media management", "Meta ad management, subject to authorization"],
    enquiryType: "political-campaign",
    serviceValue: "Political leader digital branding",
    image: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1000&q=80"
  },
  {
    id: "political-campaign-video-production",
    categoryId: "political-campaigns",
    categoryLabel: "Political Campaign",
    pricingGroup: "custom",
    popular: false,
    name: "Political Campaign Video Production",
    shortDescription: "Plan and produce approved campaign videos, interviews, speeches and social cutdowns.",
    startingPriceInr: null,
    unitLabel: "custom quote",
    priceLabel: "Custom quotation",
    deliverables: ["Production plan and format scope", "Shoot, edit and versioning requirements confirmed in proposal", "Review rounds and delivery schedule agreed before production"],
    duration: "Project-dependent",
    timeline: "Confirmed after brief, locations, assets and approvals are reviewed",
    revisions: "Defined in proposal",
    included: ["Video production and post-production scope as approved by the campaign team"],
    excluded: ["Talent, location, travel, media spend and production expenses not included in the written quote"],
    notes: "Political claims, footage, candidate likeness and required disclosures must be approved by the client before publication or advertising.",
    optionalAddOns: ["Additional cutdowns or aspect ratios", "Subtitles and language versions", "Meta ad creative adaptation, subject to authorization"],
    enquiryType: "political-campaign",
    serviceValue: "Political campaign video production",
    image: "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=1000&q=80"
  },
  {
    id: "political-social-media-management",
    categoryId: "political-campaigns",
    categoryLabel: "Political Campaign",
    pricingGroup: "custom",
    popular: false,
    name: "Political Social Media Management",
    shortDescription: "Plan and coordinate approved political content across campaign social channels.",
    startingPriceInr: null,
    unitLabel: "custom quote",
    priceLabel: "Custom quotation",
    deliverables: ["Channel and publishing scope agreed in proposal", "Content calendar and approval workflow", "Reporting cadence and response responsibilities defined before launch"],
    duration: "Monthly / campaign cycle",
    timeline: "Confirmed after access, assets and approvals are ready",
    revisions: "Defined in proposal",
    included: ["Social channel planning and publishing coordination, as scoped"],
    excluded: ["Paid media spend, bulk messaging, account verification fees and out-of-scope production"],
    notes: "The client supplies accurate, approved campaign information. We do not provide fake engagement, fake news, impersonation or misleading political content.",
    optionalAddOns: ["Campaign photography or video", "Community moderation, with boundaries agreed in writing", "Authorized Meta advertising management"],
    enquiryType: "political-campaign",
    serviceValue: "Political social media management",
    image: "https://images.unsplash.com/photo-1611162617474-5b21e879e113?auto=format&fit=crop&w=1000&q=80"
  },
  {
    id: "personal-branding",
    categoryId: "more-creative",
    categoryLabel: "Digital PR & Personal Branding",
    pricingGroup: "custom",
    popular: false,
    name: "Personal Branding & Profile Optimization",
    shortDescription: "Positioning, profile presentation and content direction for founders, experts and public figures.",
    startingPriceInr: null,
    unitLabel: "custom quote",
    priceLabel: "Custom quotation",
    deliverables: ["Positioning and audience brief", "Profile and channel recommendations", "Content direction and review scope confirmed in proposal"],
    duration: "Project or monthly",
    timeline: "Confirmed after discovery",
    revisions: "Defined in proposal",
    included: ["Personal brand strategy and profile optimization, as scoped"],
    excluded: ["Paid media spend, third-party placement fees, photography and production not included in proposal"],
    notes: "Media placements and audience growth depend on third parties and audience response; outcomes are not guaranteed.",
    optionalAddOns: ["Professional photography or video", "Digital PR and media relations", "Social media management"],
    enquiryType: "digital-pr",
    serviceValue: "Personal branding and profile optimization",
    image: "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=1000&q=80"
  }
].map((item) => ({
  ...item,
  optionalAddOns: item.optionalAddOns || ["Additional service scope quoted separately"]
}));

export const AGENCY_SERVICE_PILLARS = [
  {
    id: "digital-pr",
    label: "Digital PR & Personal Branding",
    title: "Build a digital identity people recognize.",
    shortDescription: "Shape a clear online presence for people, public figures and organizations.",
    overview: "Digital PR and personal branding connect positioning, profile presentation, reputation and content into a consistent public identity.",
    seoTitle: "Digital PR & Personal Branding Services | Last One Studio",
    seoDescription: "Personal branding, digital PR, profile optimization, reputation support and creator collaborations from Last One Studio.",
    featured: true,
    detailHref: "service-detail.html?service=digital-pr",
    projectType: "Digital PR & Personal Branding",
    serviceItemIds: ["pr-media-relations", "personal-branding", "brand-design-youtube"],
    capabilities: [
      "Personal brand positioning and online identity development",
      "Public figure digital positioning and profile optimization",
      "Digital media coverage coordination and online reputation support",
      "Influencer and creator collaboration planning",
      "Audience growth strategy and personal-brand content production"
    ],
    problems: [
      "An online profile that does not clearly communicate expertise or purpose",
      "Inconsistent brand presentation across social channels",
      "Digital PR and content activity without a shared direction"
    ],
    faqs: [
      { question: "Can you work with an individual public figure?", answer: "Yes. The positioning, channels and content scope are shaped around the person's goals, existing presence and approved materials." },
      { question: "Do you guarantee press coverage or audience growth?", answer: "No. Editorial decisions and audience response are outside the studio's control. The proposal defines the work, deliverables and review points." }
    ]
  },
  {
    id: "political-campaign-management",
    label: "Political PR & Campaign Management",
    title: "Coordinate campaign communication with care.",
    shortDescription: "Political leader branding, campaign creatives, digital advertising setup and PR coordination.",
    overview: "Bring approved campaign communication, creative production, platform setup and PR support together in a clearly scoped campaign plan.",
    seoTitle: "Political PR & Campaign Management | Last One Studio",
    seoDescription: "Political leader branding, campaign creative production, authorized Meta ad setup and campaign PR support.",
    featured: true,
    detailHref: "political-campaign-run.html",
    projectType: "Political / Election Campaign",
    serviceItemIds: [
      "political-campaign-run",
      "political-leader-branding",
      "political-campaign-video-production",
      "political-social-media-management",
      "pr-media-relations"
    ],
    capabilities: [
      "Political leader digital branding and candidate social media support",
      "Campaign posters, banners, infographics and public communication content",
      "Speech, interview and campaign video production or editing",
      "Campaign website and landing-page scope, quoted separately",
      "Meta advertising management subject to authorization and platform rules",
      "Campaign performance reporting, media coordination and PR support"
    ],
    problems: [
      "Campaign communication spread across disconnected teams and channels",
      "A need for a clear creative, publishing and review process",
      "Political-ad authorization, certification and expenditure documentation requirements"
    ],
    faqs: [
      { question: "Do you handle political-ad certification and authorization?", answer: "We help scope the workflow and required materials. The advertiser/campaign team remains responsible for accurate disclosures, approvals and certifications; platform and authority approval is not guaranteed." },
      { question: "Do you guarantee election results, reach or votes?", answer: "No. We do not guarantee votes, reach or election outcomes. The proposal covers agreed services and transparent cost records." }
    ]
  },
  {
    id: "meta-ads-performance",
    label: "Meta Ads & Performance Marketing",
    title: "Make every advertising decision measurable.",
    shortDescription: "Plan, launch and improve advertising across Meta and other approved digital channels.",
    overview: "Performance marketing combines campaign setup, creative testing and reporting. Agency management fees are separate from the media budget paid by the client.",
    seoTitle: "Meta Ads & Performance Marketing Services | Last One Studio",
    seoDescription: "Facebook and Instagram advertising, lead generation, campaign optimization and performance reporting.",
    featured: true,
    detailHref: "service-detail.html?service=meta-ads-performance",
    projectType: "Meta Ads & Performance Marketing",
    serviceItemIds: ["ads-management", "brand-campaign-run"],
    capabilities: [
      "Facebook and Instagram advertising",
      "Lead generation, brand awareness, product promotion and website traffic",
      "Conversion and retargeting campaigns, where configured and eligible",
      "Creative testing, campaign optimization and audience analysis",
      "Campaign performance reporting"
    ],
    problems: [
      "Advertising spend without a clearly agreed campaign objective",
      "Limited visibility into which creative or placements are performing",
      "Agency fees and platform media budgets being confused"
    ],
    faqs: [
      { question: "Is the ad budget included in the agency fee?", answer: "No. The service fee pays for agency management. Advertising media spend is paid separately by the client to the platform." },
      { question: "Can you promise a specific cost per lead or return?", answer: "No. Results depend on the offer, market, creative, budget, tracking and platform delivery. We agree on the work and reporting, not a guaranteed outcome." }
    ]
  },
  {
    id: "brand-product-growth",
    label: "Brand & Product Growth",
    title: "Give launches and growth a connected plan.",
    shortDescription: "Campaign strategy and creative support for products, e-commerce and growing brands.",
    overview: "Connect product storytelling, creative production, social content and paid-media planning around a brief and a defined customer journey.",
    seoTitle: "Brand & Product Growth Services | Last One Studio",
    seoDescription: "Product launch campaigns, e-commerce marketing, brand awareness, product photography and growth strategy.",
    featured: true,
    detailHref: "service-detail.html?service=brand-product-growth",
    projectType: "Brand & Product Growth",
    serviceItemIds: ["product-growth-campaign", "growth-studio-combo", "photography-session", "ad-production-basic"],
    capabilities: [
      "Product launch campaign strategy and brand awareness",
      "E-commerce marketing and product promotion",
      "Product photography and promotional video production",
      "Social media and creator marketing coordination",
      "Landing-page optimization and business growth consulting"
    ],
    problems: [
      "Product messaging and creative activity that do not work together",
      "A launch plan that needs content, social and advertising coordination",
      "A need to clarify the work before setting a campaign budget"
    ],
    faqs: [
      { question: "Can you support a product launch from planning through content?", answer: "Yes. We can combine the relevant strategy, content, production and marketing services in a scoped proposal." },
      { question: "Is e-commerce ad spend or creator cost included?", answer: "No. Platform media spend, creator fees and other third-party costs are identified separately in the proposal." }
    ]
  },
  {
    id: "content-production",
    label: "Content Production & Creative Media",
    title: "Make the content your channels need.",
    shortDescription: "Video, photography, editing, motion graphics and campaign creative production.",
    overview: "Plan and produce visual content for brands, public figures and organizations, from short-form video to longer campaign and corporate work.",
    seoTitle: "Content Production & Creative Media | Last One Studio",
    seoDescription: "Professional video shoots, Reels, YouTube editing, promotional films, photography, motion graphics and design.",
    featured: true,
    detailHref: "service-detail.html?service=content-production",
    projectType: "Content Production & Creative Media",
    serviceItemIds: ["reels-editing", "youtube-editing", "video-shoot-half", "ad-production-basic", "photography-session", "political-campaign-video-production"],
    capabilities: [
      "Professional video shooting and video editing",
      "Instagram Reels, YouTube videos and promotional advertisements",
      "Corporate films, interviews, podcasts and product shoots",
      "Photography, motion graphics, graphic design and campaign creatives",
      "Short-form and long-form content production"
    ],
    problems: [
      "A brief that needs the right production format and scope",
      "Content production and post-production that need to stay coordinated",
      "Multiple versions or formats that need to be planned before production"
    ],
    faqs: [
      { question: "Can you quote a shoot or video before all details are ready?", answer: "We can provide a starting price where available. A final quote depends on runtime, shoot days, locations, crew, talent and post-production scope." },
      { question: "Are travel, talent and location expenses included?", answer: "Only when explicitly included in the written scope. Travel, talent, special locations and other production expenses are identified separately." }
    ]
  },
  {
    id: "social-media-management",
    label: "Social Media Management",
    title: "Keep social channels consistent and useful.",
    shortDescription: "Planning, content calendars, publishing coordination and reporting across social platforms.",
    overview: "A social media retainer can connect channel strategy, content planning, publishing and review into a repeatable monthly workflow.",
    seoTitle: "Social Media Management Services | Last One Studio",
    seoDescription: "Instagram, Facebook and YouTube management, content calendars, publishing coordination and monthly analytics.",
    featured: false,
    detailHref: "service-detail.html?service=social-media-management",
    projectType: "Social Media Management",
    serviceItemIds: ["social-media-monthly", "political-social-media-management"],
    capabilities: [
      "Instagram, Facebook and YouTube management",
      "Content calendar creation and post or Reel publishing",
      "Community-management scope agreed with the client",
      "Social media strategy and analytics",
      "Monthly reporting"
    ],
    problems: [
      "Irregular posting without an agreed calendar",
      "Social content that is not connected to brand or campaign priorities",
      "Limited visibility into monthly activity and reporting"
    ],
    faqs: [
      { question: "Does social management include on-site filming?", answer: "Only if filming is included in the selected service scope. Shoots and paid advertising are otherwise quoted separately." },
      { question: "Which channels can you manage?", answer: "Instagram and Facebook are included in the existing monthly catalog offer. YouTube or other channels can be added when confirmed in the proposal." }
    ]
  },
  {
    id: "influencer-creator-marketing",
    label: "Influencer & Creator Marketing",
    title: "Bring the right creators into the brief.",
    shortDescription: "Creator discovery, sponsored-content coordination and campaign tracking.",
    overview: "Plan creator collaborations around brand fit, audience context, agreed deliverables and transparent third-party costs.",
    seoTitle: "Influencer & Creator Marketing Services | Last One Studio",
    seoDescription: "Influencer discovery, creator collaborations, sponsored-content coordination and campaign performance tracking.",
    featured: false,
    detailHref: "service-detail.html?service=influencer-creator-marketing",
    projectType: "Influencer & Creator Marketing",
    serviceItemIds: ["influencer-creator-marketing"],
    capabilities: [
      "Influencer and creator discovery",
      "Creator collaborations and sponsored-content coordination",
      "Creator branding and campaign brief alignment",
      "Approval coordination and campaign tracking",
      "Performance review against agreed campaign goals"
    ],
    problems: [
      "Creator selection that needs to be tied to a clear brief",
      "Sponsored-content approvals and deliverables that need coordination",
      "Creator fees and campaign-management fees that need clear separation"
    ],
    faqs: [
      { question: "Are influencer or creator fees included?", answer: "No. Creator fees, usage rights, production and travel costs are separate and will be confirmed before a booking is made." },
      { question: "Can you guarantee creator reach or engagement?", answer: "No. We can coordinate the agreed campaign and report available results, but audience response and platform delivery are not guaranteed." }
    ]
  }
];

export function buildServiceEnquiryUrl({ itemId = "", pillarId = "", packageName = "", estimate = "" } = {}) {
  const params = new URLSearchParams();
  if (itemId) params.set("item", itemId);
  else if (pillarId) params.set("pillar", pillarId);
  if (packageName) params.set("pkg", packageName);
  if (estimate) params.set("estimate", estimate);
  return `service-enquiry.html?${params.toString()}`;
}

export const SERVICE_PACKAGES = [
  {
    pillarId: "digital-pr",
    title: "Digital PR",
    priceNote: "Media placement or syndication fees, if needed, are separate.",
    plans: [
      { name: "Starter", priceLabel: "₹15,000–₹25,000 / month", minPriceInr: 15000, maxPriceInr: 25000 },
      { name: "Professional", priceLabel: "₹30,000–₹50,000 / month", minPriceInr: 30000, maxPriceInr: 50000 },
      { name: "Enterprise", priceLabel: "Custom quotation", custom: true }
    ]
  },
  {
    pillarId: "political-campaign-management",
    title: "Political Campaign Management",
    priceNote: "Media spend, applicable certification or platform fees, travel and talent are separate.",
    plans: [
      { name: "Starter", priceLabel: "₹15,000–₹25,000 / month", minPriceInr: 15000, maxPriceInr: 25000 },
      { name: "Professional", priceLabel: "₹50,000–₹1,00,000 / month", minPriceInr: 50000, maxPriceInr: 100000 },
      { name: "Full Campaign Production", priceLabel: "₹1,00,000–₹3,00,000+ / month", minPriceInr: 100000, maxPriceInr: 300000, custom: true }
    ]
  },
  {
    pillarId: "meta-ads-performance",
    title: "Performance Marketing",
    priceNote: "Agency management fee only. Media spend is paid separately to the advertising platform.",
    plans: [
      { name: "Starter", priceLabel: "₹10,000 / month", minPriceInr: 10000 },
      { name: "Growth", priceLabel: "₹20,000 / month", minPriceInr: 20000 },
      { name: "Advanced", priceLabel: "Custom quotation", custom: true }
    ]
  },
  {
    pillarId: "brand-product-growth",
    title: "Brand & Product Growth",
    priceNote: "Media budgets, creator fees and production expenses depend on the approved scope.",
    serviceItemIds: ["product-growth-campaign", "growth-studio-combo"]
  },
  {
    pillarId: "content-production",
    title: "Content Production",
    priceNote: "Talent, location, travel and additional production requirements are quoted separately.",
    serviceItemIds: ["reels-editing", "video-shoot-half", "ad-production-basic"]
  },
  {
    pillarId: "social-media-management",
    title: "Social Media Management",
    priceNote: "On-site shoots and paid advertising are not included unless scoped.",
    serviceItemIds: ["social-media-monthly"]
  },
  {
    pillarId: "influencer-creator-marketing",
    title: "Influencer & Creator Marketing",
    priceNote: "Creator fees, usage rights and third-party production costs are separate.",
    serviceItemIds: ["influencer-creator-marketing"]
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
  { id: "ads-management", label: "Meta / Google Ads Management (Monthly)", unitPriceInr: 10000, unit: "month", defaultQty: 1, maxQty: 6, serviceValue: "Meta Ads" },
  { id: "pr-media-relations", label: "Public Relations & Reputation Management (Monthly)", unitPriceInr: 15000, unit: "month", defaultQty: 1, maxQty: 6, serviceValue: "PR and media relations" },
  { id: "brand-campaign-run", label: "Lead-Gen Campaign Run (Monthly)", unitPriceInr: 19999, unit: "month", defaultQty: 1, maxQty: 6, serviceValue: "Lead generation campaign" },
  { id: "political-campaign-run", label: "Political & Election Campaign Run (Monthly)", unitPriceInr: 15000, unit: "month", defaultQty: 1, maxQty: 6, serviceValue: "Political campaign and voter outreach" },
  { id: "brand-design-youtube", label: "Brand Identity / Graphic & Thumbnail Pack", unitPriceInr: 3999, unit: "pack", defaultQty: 1, maxQty: 10, serviceValue: "Brand identity and graphic design" },
  { id: "political-leader-branding", label: "Political Leader Digital Branding", unitPriceInr: null, unit: "custom", defaultQty: 1, maxQty: 1, quoteOnly: true, serviceValue: "Political leader digital branding" },
  { id: "political-campaign-video-production", label: "Political Campaign Video Production", unitPriceInr: null, unit: "custom", defaultQty: 1, maxQty: 1, quoteOnly: true, serviceValue: "Political campaign video production" },
  { id: "political-social-media-management", label: "Political Social Media Management", unitPriceInr: null, unit: "custom", defaultQty: 1, maxQty: 1, quoteOnly: true, serviceValue: "Political social media management" },
  { id: "personal-branding", label: "Personal Branding & Profile Optimization", unitPriceInr: null, unit: "custom", defaultQty: 1, maxQty: 1, quoteOnly: true, serviceValue: "Personal branding and profile optimization" },
  { id: "product-growth-campaign", label: "Product Launch & Brand Growth Campaign", unitPriceInr: null, unit: "custom", defaultQty: 1, maxQty: 1, quoteOnly: true, serviceValue: "Brand and product growth" },
  { id: "influencer-creator-marketing", label: "Influencer & Creator Collaboration", unitPriceInr: null, unit: "custom", defaultQty: 1, maxQty: 1, quoteOnly: true, serviceValue: "Influencer and creator marketing" }
];

export function calculatePackageBuilderEstimate(items, selections) {
  const selectedItems = [];
  let total = 0;

  for (const item of items) {
    const selection = selections.get(item.id);
    if (!selection || !selection.selected) continue;

    const quantity = item.quoteOnly
      ? 1
      : Math.max(1, Math.min(item.maxQty, Number(selection.qty) || 1));
    const amount = item.quoteOnly ? null : item.unitPriceInr * quantity;
    if (amount !== null) total += amount;
    selectedItems.push({ item, quantity, amount, quoteOnly: Boolean(item.quoteOnly) });
  }

  return {
    selectedItems,
    total,
    requiresQuote: selectedItems.some((selection) => selection.quoteOnly)
  };
}

export const FAQ_ITEMS = [
  {
    q: "Why do prices say 'Starting at' instead of fixed rates?",
    a: "Every production has unique creative scope, shoot complexity, runtime, and turnaround requirements. Published starting prices give you a clear baseline, and we confirm a tailored quotation after reviewing your brief."
  },
  {
    q: "Is Meta or Google advertising budget included in Ads Management?",
    a: "No. The ₹10,000/month starting agency fee covers campaign strategy, setup, creative testing, and optimization. Your advertising spend is paid directly to Meta or Google from your own ad account."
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
    q: "How do Political & Election Campaign Runs work?",
    a: "Political leader branding, approved campaign content, social management, PR and advertising setup are scoped in a written proposal. Meta authorization/disclaimers and applicable ECI/MCMC requirements must be met; the campaign team supplies accurate details and maintains transparent spend records. Media spend is separate. We do not provide fake engagement or misleading political content, and do not guarantee outcomes."
  },
  {
    q: "Can I combine multiple services into one monthly or custom package?",
    a: "Yes. The Package Builder combines priced services with custom-quote services. It shows an indicative baseline where prices are available and clearly marks any additional scope that requires a quotation."
  },
  {
    q: "Are creator fees and platform advertising spend included?",
    a: "No. Advertising budgets are paid directly to the platform from your authorized account. Creator fees, usage rights, media placement, travel and other third-party costs are quoted separately unless the written proposal explicitly includes them."
  }
];

export function formatInr(amount) {
  return `₹${Number(amount).toLocaleString("en-IN")}`;
}
