// Rich chapters (with video & reference photo materials) and domain-specific quizzes
// for all 24 Academy courses and 12 Internship tracks.

const DISCIPLINE_MEDIA = {
  "Post-Production": {
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    posterUrl: "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=1200&q=80",
    photos: [
      { url: "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=1000&q=80", caption: "Multi-track NLE timeline: A-roll, B-roll, dialogue, and SFX stems" },
      { url: "https://images.unsplash.com/photo-1536240478700-b869070f9279?auto=format&fit=crop&w=1000&q=80", caption: "Color grading scopes: waveform, parade, and skin-tone vectorscope" }
    ]
  },
  Film: {
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
    posterUrl: "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1200&q=80",
    photos: [
      { url: "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1000&q=80", caption: "On-set slate & camera blocking for narrative scene continuity" },
      { url: "https://images.unsplash.com/photo-1518676590629-3dcbd9c5a5c9?auto=format&fit=crop&w=1000&q=80", caption: "Anamorphic lens framing and motivated key-light contrast" }
    ]
  },
  Image: {
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
    posterUrl: "https://images.unsplash.com/photo-1492619375914-88005aa9e8fb?auto=format&fit=crop&w=1200&q=80",
    photos: [
      { url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1000&q=80", caption: "Soft diffused key light with subtle edge separation on portrait subject" },
      { url: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1000&q=80", caption: "Commercial product framing: crisp specular highlights & clean backdrop" }
    ]
  },
  Commercial: {
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4",
    posterUrl: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=80",
    photos: [
      { url: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1000&q=80", caption: "Hero product commercial frame with bold color contrast" },
      { url: "https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=1000&q=80", caption: "Campaign set lighting & brand world atmosphere" }
    ]
  },
  Marketing: {
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4",
    posterUrl: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=80",
    photos: [
      { url: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1000&q=80", caption: "Campaign analytics & full-funnel attribution dashboard" },
      { url: "https://images.unsplash.com/photo-1611162617474-5b21e879e113?auto=format&fit=crop&w=1000&q=80", caption: "Multi-platform content calendar & Reels publishing rhythm" }
    ]
  },
  Performance: {
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4",
    posterUrl: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=80",
    photos: [
      { url: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1000&q=80", caption: "ROAS, CPA, and creative hook-rate diagnostics" },
      { url: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1000&q=80", caption: "Ad creative A/B testing matrix across cold & retargeting audiences" }
    ]
  },
  Design: {
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
    posterUrl: "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=1200&q=80",
    photos: [
      { url: "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=1000&q=80", caption: "Editorial grid system, typography hierarchy, and brand color tokens" },
      { url: "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=1000&q=80", caption: "High-CTR thumbnail & social carousel layout composition" }
    ]
  },
  Creative: {
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4",
    posterUrl: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80",
    photos: [
      { url: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1000&q=80", caption: "Creator pre-production: hook scripting, framing, and audio check" },
      { url: "https://images.unsplash.com/photo-1492619375914-88005aa9e8fb?auto=format&fit=crop&w=1000&q=80", caption: "Studio setup for talking-head authority and YouTube packaging" }
    ]
  }
};

const DISCIPLINE_QUIZZES = {
  "Post-Production": [
    {
      id: "pp-1",
      question: "What is the primary purpose of an L-cut or J-cut in narrative and commercial editing?",
      options: [
        "To overlap audio across picture edits for smoother pacing and continuity",
        "To export video at a lower bitrate for social media",
        "To apply LUTs before assembling the timeline",
        "To remove all ambient room tone"
      ],
      correctIndex: 0,
      explanation: "L-cuts and J-cuts let audio lead or trail the visual cut, hiding jarring transitions and maintaining story flow."
    },
    {
      id: "pp-2",
      question: "Why should editors use proxy media when cutting 4K/6K RAW footage?",
      options: [
        "Proxies permanently replace the camera originals on export",
        "Proxies enable smooth real-time playback while linking back to full-res originals for final render",
        "Proxies automatically color grade log footage",
        "Proxies reduce audio sample rate"
      ],
      correctIndex: 1,
      explanation: "Lightweight proxy files keep timeline scrubbing responsive and relink to full-resolution camera originals for mastering."
    },
    {
      id: "pp-3",
      question: "What loudness target is standard for YouTube and web stereo delivery?",
      options: ["-3 LUFS", "-14 LUFS", "-40 LUFS", "0 dBTP continuous"],
      correctIndex: 1,
      explanation: "Streaming platforms like YouTube normalize around -14 LUFS integrated loudness with -1 dBTP true peak headroom."
    }
  ],
  Film: [
    {
      id: "fl-1",
      question: "In narrative cinematography, what does the 180-degree rule preserve?",
      options: [
        "Camera battery life",
        "Consistent screen direction and spatial orientation between subjects",
        "Exact 180-second scene runtime",
        "Automatic white balance"
      ],
      correctIndex: 1,
      explanation: "Keeping the camera on one side of the axis of action ensures characters appear to look and move consistently across cuts."
    },
    {
      id: "fl-2",
      question: "What is the primary role of a call sheet during pre-production and shoot days?",
      options: [
        "To replace the screenplay",
        "To coordinate crew call times, locations, cast schedule, and emergency contacts",
        "To store final color LUTs",
        "To publish behind-the-scenes reels"
      ],
      correctIndex: 1,
      explanation: "The call sheet aligns every department on schedule, locations, scene order, and logistics for the shoot day."
    },
    {
      id: "fl-3",
      question: "Which lighting setup creates dramatic contrast on a subject's face?",
      options: [
        "Flat front lighting with zero negative fill",
        "High key-to-fill ratio with motivated side/back key and negative fill",
        "Uncontrolled overhead fluorescent light",
        "Equal 1:1 bounce on both sides"
      ],
      correctIndex: 1,
      explanation: "A higher key-to-fill ratio combined with negative fill carves depth and mood on camera."
    }
  ],
  Image: [
    {
      id: "im-1",
      question: "How does increasing the size of a light source relative to your subject affect shadows?",
      options: [
        "Makes shadows harder and sharper",
        "Produces softer, more gradual shadow transitions",
        "Eliminates exposure changes",
        "Turns color temperature cooler"
      ],
      correctIndex: 1,
      explanation: "Larger apparent light sources (softboxes, scrims) wrap around subjects and create soft shadow falloff."
    },
    {
      id: "im-2",
      question: "Why is tethered shooting valuable in commercial product and portrait sessions?",
      options: [
        "Clients and crew can inspect focus, framing, and lighting live on a calibrated monitor",
        "It disables RAW capture",
        "It replaces all retouching",
        "It forces JPEG compression"
      ],
      correctIndex: 0,
      explanation: "Tethering catches micro-details (dust, reflections, expression, focus) on set before wrap."
    },
    {
      id: "im-3",
      question: "Which shutter speed rule helps prevent handheld motion blur on a 50mm lens?",
      options: [
        "At least 1/focal-length (e.g., 1/60s or faster, 1/125s+ for movement)",
        "Always 1/4s",
        "Only Bulb mode",
        "1/2s with ISO 100"
      ],
      correctIndex: 0,
      explanation: "Using at least 1/focal-length (or faster for moving subjects) keeps handheld stills sharp."
    }
  ],
  Commercial: [
    {
      id: "cm-1",
      question: "In a 15-to-30 second commercial, what should happen in the first 3 seconds?",
      options: [
        "Full end-credits roll",
        "A clear visual hook or product problem/desire statement",
        "A 10-second black fade-in",
        "Legal disclaimers only"
      ],
      correctIndex: 1,
      explanation: "Modern commercial spots must earn attention immediately with a compelling visual hook."
    },
    {
      id: "cm-2",
      question: "Why do commercial productions capture 16:9 AND 9:16 safe-zone framing?",
      options: [
        "To deliver hero brand films and vertical social cutdowns from one shoot",
        "To double the camera rental fee",
        "Because 9:16 cannot be edited",
        "To avoid color grading"
      ],
      correctIndex: 0,
      explanation: "Protecting 9:16 safe margins during production lets post teams deliver TV/YouTube and Reels/Shorts seamlessly."
    },
    {
      id: "cm-3",
      question: "Which items are typically billed separately from a base production crew fee?",
      options: [
        "Camera operator's time",
        "Actor/model casting fees, special location permits, props, and outstation travel",
        "Exporting the master MP4",
        "Reading the brief"
      ],
      correctIndex: 1,
      explanation: "Third-party talent, permits, custom props, and travel vary per script and are quoted transparently."
    }
  ],
  Marketing: [
    {
      id: "mk-1",
      question: "What makes a monthly social media content calendar effective for a brand?",
      options: [
        "Posting random memes daily with no pillars",
        "Balancing clear content pillars (education, proof, story, offer) with measurable KPIs",
        "Never reviewing analytics",
        "Using identical captions for every platform"
      ],
      correctIndex: 1,
      explanation: "Structured pillars align creative output with brand positioning and conversion goals."
    },
    {
      id: "mk-2",
      question: "Which metric best measures whether a Reels hook stopped viewers from scrolling?",
      options: ["3-second hold rate / initial retention", "Page font size", "File size in MB", "Number of hashtags alone"],
      correctIndex: 0,
      explanation: "The 3-second hold rate shows whether the opening frame and hook retained attention."
    },
    {
      id: "mk-3",
      question: "Why should organic social content and paid ads share creative learnings?",
      options: [
        "Top-performing organic hooks make strong paid ad creatives",
        "Organic posts automatically pay Meta ad spend",
        "They should never use the same brand guidelines",
        "It disables pixel tracking"
      ],
      correctIndex: 0,
      explanation: "Organic winners validate messaging before scaling budget behind them in paid campaigns."
    }
  ],
  Performance: [
    {
      id: "pf-1",
      question: "In Meta or Google Ads, is the client's ad spend included in the agency management fee?",
      options: [
        "Yes, always",
        "No — ad spend is paid separately by the client directly to the ad platform",
        "Only on weekends",
        "Only for video ads"
      ],
      correctIndex: 1,
      explanation: "Management fees cover strategy, setup, and optimization; platform ad budgets are billed directly to the client's ad account."
    },
    {
      id: "pf-2",
      question: "If CTR drops and frequency climbs above 4.0 while CPA rises, what is the most likely cause?",
      options: [
        "Creative fatigue — time to rotate fresh ad hooks and visuals",
        "Too many conversions",
        "The pixel is too fast",
        "Screen resolution is too high"
      ],
      correctIndex: 0,
      explanation: "High frequency + falling CTR signals audience fatigue, requiring fresh creative angles."
    },
    {
      id: "pf-3",
      question: "Why must conversion tracking (Pixel / CAPI / GA4) be verified before scaling spend?",
      options: [
        "Ad algorithms optimize delivery based on accurate conversion signals",
        "It changes video frame rate",
        "It removes the need for landing pages",
        "It hides campaign reports"
      ],
      correctIndex: 0,
      explanation: "Without clean conversion attribution, automated bidding optimizes for low-quality clicks."
    }
  ],
  Design: [
    {
      id: "ds-1",
      question: "What is the #1 rule for YouTube thumbnail typography?",
      options: [
        "Include a 40-word paragraph",
        "Use 2–5 high-contrast words readable at small mobile sizes",
        "Use thin script fonts over busy backgrounds",
        "Repeat the exact full video title word-for-word"
      ],
      correctIndex: 1,
      explanation: "Mobile viewers scan thumbnails at tiny sizes; bold, concise text complementing the title wins clicks."
    },
    {
      id: "ds-2",
      question: "Why use an 8px or 12-column grid system in brand and social layouts?",
      options: [
        "To enforce visual hierarchy, alignment, and consistent spacing across assets",
        "To restrict colors to black and white",
        "To prevent exporting PNGs",
        "To avoid using typography"
      ],
      correctIndex: 0,
      explanation: "Consistent grids make multi-slide carousels and brand kits look cohesive and intentional."
    },
    {
      id: "ds-3",
      question: "Which file format preserves crisp vector brand logos for print and web scaling?",
      options: ["SVG / PDF / AI vector", "Low-res 72dpi JPEG", "GIF", "BMP"],
      correctIndex: 0,
      explanation: "Vector formats scale infinitely without pixelation across billboards, merch, and screens."
    }
  ],
  Creative: [
    {
      id: "cr-1",
      question: "What separates a high-performing creator video from a generic talking-head clip?",
      options: [
        "Clear packaging (title + thumbnail), strong opening hook, and visual pattern interrupts",
        "Recording without a microphone",
        "Skipping pre-production",
        "A 45-second silent intro"
      ],
      correctIndex: 0,
      explanation: "Packaging earns the click; tight pacing and pattern interrupts sustain watch time."
    },
    {
      id: "cr-2",
      question: "Why record clean room tone and check audio levels before filming?",
      options: [
        "Good audio makes viewers forgive imperfect video, while bad audio ruins great visuals",
        "Audio cannot be edited in post",
        "It increases camera ISO",
        "It automatically writes captions"
      ],
      correctIndex: 0,
      explanation: "Clean dialogue capture saves hours in post and elevates perceived production value."
    },
    {
      id: "cr-3",
      question: "When using AI tools in a studio workflow, what must always remain human-led?",
      options: [
        "Creative direction, factual/brand accuracy, copyright safety, and final QA review",
        "Nothing",
        "Only file naming",
        "Only turning on the monitor"
      ],
      correctIndex: 0,
      explanation: "AI speeds up drafts, transcripts, and pre-viz, while human creative judgment ensures brand quality."
    }
  ]
};

export function buildCourseCurriculum(course) {
  const media = DISCIPLINE_MEDIA[course.category] || DISCIPLINE_MEDIA.Creative;
  const quiz = DISCIPLINE_QUIZZES[course.category] || DISCIPLINE_QUIZZES.Creative;
  const modules = Array.isArray(course.modules) ? course.modules : JSON.parse(course.modules_json || "[]");

  const chapters = modules.map((modTitle, idx) => {
    const photo = media.photos[idx % media.photos.length];
    return {
      index: idx,
      title: modTitle,
      duration: `${18 + idx * 7} min`,
      summary: `Hands-on studio lesson covering ${modTitle.toLowerCase()} with real project rushes and structured critique.`,
      videoUrl: media.videoUrl,
      posterUrl: media.posterUrl,
      referencePhotoUrl: photo.url,
      photoCaption: photo.caption,
      takeaway: idx === modules.length - 1
        ? `Final Prep: ${course.assignmentPrompt || course.assignment_prompt}`
        : `Apply ${modTitle} directly to your practical exercise before moving to the next chapter.`
    };
  });

  return { chapters, quiz };
}

export function buildInternshipCurriculum(track) {
  const div = track.division || "";
  const categoryKey = div.includes("Post")
    ? "Post-Production"
    : div.includes("Film")
      ? "Film"
      : div.includes("Image")
        ? "Image"
        : div.includes("Commercial")
          ? "Commercial"
          : div.includes("Design")
            ? "Design"
            : div.includes("Digital")
              ? "Marketing"
              : "Creative";

  const media = DISCIPLINE_MEDIA[categoryKey] || DISCIPLINE_MEDIA.Creative;
  const quiz = DISCIPLINE_QUIZZES[categoryKey] || DISCIPLINE_QUIZZES.Creative;

  const chapters = [
    {
      index: 0,
      title: `${track.title} Studio Standards & Briefing`,
      duration: "20 min",
      summary: `Understand how ${track.title} interns collaborate with Producers and Mentors inside LAST ONE STUDIO.`,
      videoUrl: media.videoUrl,
      posterUrl: media.posterUrl,
      referencePhotoUrl: media.photos[0].url,
      photoCaption: media.photos[0].caption,
      takeaway: `Eligibility baseline: ${track.eligibility}`
    },
    {
      index: 1,
      title: "Asset Prep, Naming & Workflow Hygiene",
      duration: "25 min",
      summary: "Learn folder structures, proxy/export conventions, version control, and client confidentiality rules.",
      videoUrl: media.videoUrl,
      posterUrl: media.posterUrl,
      referencePhotoUrl: media.photos[1 % media.photos.length].url,
      photoCaption: media.photos[1 % media.photos.length].caption,
      takeaway: "Every deliverable must be cleanly versioned (v1, v2) with clear submission notes."
    },
    {
      index: 2,
      title: "Supervised Task Execution & Critique",
      duration: "30 min",
      summary: `Walk through a real ${track.title} task from assignment to first mentor review.`,
      videoUrl: media.videoUrl,
      posterUrl: media.posterUrl,
      referencePhotoUrl: media.photos[0].url,
      photoCaption: media.photos[0].caption,
      takeaway: `Screening prompt focus: ${track.assessmentPrompt || track.assessment_prompt}`
    },
    {
      index: 3,
      title: "Revision Loops & Client-Ready QA Sign-Off",
      duration: "22 min",
      summary: "How mentor feedback turns into final QA approval before work ever reaches a client.",
      videoUrl: media.videoUrl,
      posterUrl: media.posterUrl,
      referencePhotoUrl: media.photos[1 % media.photos.length].url,
      photoCaption: media.photos[1 % media.photos.length].caption,
      takeaway: `Terms: ${track.compensationTerms || track.compensation_terms}`
    }
  ];

  return { chapters, quiz };
}

export function sanitizeQuizForClient(quiz) {
  return quiz.map((q) => ({
    id: q.id,
    question: q.question,
    options: q.options
  }));
}

export function gradeQuiz(quiz, answers) {
  const safeAnswers = Array.isArray(answers) ? answers : [];
  let correctCount = 0;
  const results = quiz.map((q, idx) => {
    const selected = Number(safeAnswers[idx]);
    const isCorrect = selected === q.correctIndex;
    if (isCorrect) correctCount += 1;
    return {
      id: q.id,
      selected,
      correctIndex: q.correctIndex,
      isCorrect,
      explanation: q.explanation
    };
  });
  const score = quiz.length ? Math.round((correctCount / quiz.length) * 100) : 0;
  return { score, correctCount, total: quiz.length, passed: score >= 67, results };
}
