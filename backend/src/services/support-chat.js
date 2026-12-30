const GEMINI_MODEL = "gemini-3.1-flash-lite";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const HINDI_REQUEST = /(?:\b(?:in|speak|reply|respond|talk|answer|continue|chat|bat|baat)\b.{0,30}\b(?:hindi|hindee|hinglish|hndi)\b|\b(?:hindi|hindee|hinglish|hndi)\s*(?:me|m|mein|main|me\s+baat|baat|bol)\w*|(?:हिंदी|हिन्दी).{0,30}(?:में|बात|बोल|जवाब))/iu;
const ENGLISH_REQUEST = /(?:\b(?:in|speak|reply|respond|talk|answer|continue|chat)\b.{0,30}\benglish\b|\benglish\s+(?:me|m|mein|main)(?:\s+(?:baat|bol)\w*)?|(?:अंग्रेज़ी|अंग्रेजी).{0,30}(?:में|बात|बोल|जवाब))/iu;
const HINGLISH_TEXT = /\b(?:kya|hai|hain|mujhe|muje|aap|apke|apki|apko|tum|tu|kaise|batao|btao|btado|batado|bta|chahiye|baat|kr|krna|krni|krdo|krwa|krwana|karo|kijiye|kar|karna|karwana|hume|hum|iske|iska|iski|ye|yeh|wo|woh|acha|accha|nahi|nahin|nhi|kitna|kitne|kahan|kaha|kab|kyun|kyu|aur|mera|meri|mere|bhai|yaar|aby|abey|sun|suno|koi|kuch|haan|ha|thik|theek|banao|banwana|milega|milegi|hoga|hogi|kaun|konsa|kaunsa|daam|dam|paise|paisa|kharcha|din|muft|shukriya|dhanyavaad|namaste|namaskar)\b/i;

function getResponseLanguage(messages) {
  const userMessages = messages.filter((message) => message.role === "user").map((message) => message.text);
  for (let index = userMessages.length - 1; index >= 0; index -= 1) {
    if (ENGLISH_REQUEST.test(userMessages[index])) return "en";
    if (HINDI_REQUEST.test(userMessages[index])) return "hi";
  }
  const latestMessage = userMessages[userMessages.length - 1] || "";
  return /[\u0900-\u097f]/.test(latestMessage) || HINGLISH_TEXT.test(latestMessage) ? "hi" : "en";
}

function isUnclearMessage(text) {
  const cleaned = text.trim();
  if (!cleaned) return true;
  if (cleaned.length <= 2 && !/^(hi|ok|ha)$/i.test(cleaned)) return true;
  const words = cleaned.split(/\s+/).filter(Boolean);
  const weirdWords = words.filter(
    (w) => /^[a-z]{4,}$/i.test(w) && (!/[aeiou]/i.test(w) || /[bcdfghjklmnpqrstvwxyz]{5,}/i.test(w))
  );
  if (words.length >= 1 && weirdWords.length > 0 && weirdWords.length / words.length >= 0.3) return true;
  return false;
}

function quickHelpReply(question, publicContext, language) {
  const normalized = question.toLowerCase();
  const hindi = language === "hi";

  if (HINDI_REQUEST.test(question)) {
    return "बिल्कुल भाई! अब मैं हिंदी / Hinglish में जवाब दूँगा। मुझसे Last One Studio की किसी भी चीज़ के बारे में पूछो — सेवाएँ (PR, Ads, Political Campaigns, Video Editing, Shoots, Photography), कीमतें, Free व Paid कोर्स, इंटर्नशिप या प्रोजेक्ट शुरू करने का तरीका। आप क्या जानना चाहते हैं?";
  }
  if (ENGLISH_REQUEST.test(question)) {
    return "Sure, I’ll reply in English from now on. Ask me anything about Last One Studio — PR, Ads, Political Campaigns, Video Editing, Shoots, Photography, pricing, Academy courses, internships, or starting a project.";
  }
  if (/(?:\b(?:hi|hii|hlo|hello|hey|namaste|namaskar|good morning|good evening|bhai|yaar)\b|नमस्ते|नमस्कार)/i.test(normalized) && normalized.split(/\s+/).length <= 5) {
    return hindi
      ? "नमस्ते! मैं Last One Studio का Studio Assistant हूँ। आप PR, Political Campaign, Ads, Video Editing, Shoot, Photography, कीमतें, कोर्स या इंटर्नशिप के बारे में कुछ भी पूछ सकते हैं।"
      : "Hi! I’m the Last One Studio assistant. Ask me about PR, Political Campaigns, Ads, Video Editing, Shoots, Photography, pricing, courses, or internships.";
  }
  if (/(?:\b(?:thanks|thank you|shukriya|dhanyavaad|thnx|ty|bye|ok|okay|thik|theek)\b|धन्यवाद|शुक्रिया)/i.test(normalized) && normalized.split(/\s+/).length <= 5) {
    return hindi
      ? "आपका स्वागत है! Last One Studio की वेबसाइट, सेवाओं, कोर्स या इंटर्नशिप से जुड़ा कोई भी सवाल हो तो बेझिझक पूछिए।"
      : "You’re welcome! Let me know if you need anything else about Last One Studio’s services, courses, or internships.";
  }
  if (isUnclearMessage(question)) {
    return hindi
      ? "लगता है आपका संदेश ठीक से समझ नहीं आया 😅 कृपया अपना सवाल थोड़ा साफ़ लिखें — जैसे:\n• \"Reels editing ka rate kya hai?\"\n• \"Political campaign me kya milega?\"\n• \"Free course kaise join karu?\"\n• \"Internship ke liye apply kaise karu?\""
      : "I didn’t quite catch that message. Try asking something like:\n• \"What services do you offer?\"\n• \"How much is Reels editing or Ads management?\"\n• \"Are there free courses?\"\n• \"How do I apply for an internship?\"";
  }

  // PR & Reputation Management
  if (/(?:\b(?:pr|public relations?|press|media|news|reputation|crisis|founder pr|leader pr)\b|पीआर|प्रेस|मीडिया|छवि|बदनामी)/i.test(normalized)) {
    return hindi
      ? "Public Relations & Reputation Management ₹19,999/महीना से शुरू होता है। इसमें प्रेस रिलीज़, मीडिया पिचिंग, फाउंडर/लीडर नैरेटिव पोज़िशनिंग और क्राइसिस रिस्पॉन्स शामिल है। थर्ड-पार्टी पब्लिकेशन फीस अलग से होती है। पूरा विवरण services.html या start-project.html पर देखें।"
      : "Public Relations & Reputation Management starts at ₹19,999/month. It covers press releases, media pitching, founder/leader positioning, and rapid-response reputation monitoring. Third-party publication fees are billed separately. See services.html or submit a brief at start-project.html.";
  }

  // Political & Election Campaigns
  if (/(?:\b(?:election|politic|political|campaign|leader|voter|vote|constituency|rally|manifesto|neta|chunav)\b|चुनाव|राजनीति|राजनीतिक|अभियान|नेता|मतदाता|रैली)/i.test(normalized)) {
    return hindi
      ? "Political & Election Campaign Run ₹24,999/महीना से शुरू होता है। इसमें कैंडिडेट ब्रांडिंग, 20+ रैली व स्पीच Reels, मैनिफेस्टो ग्राफिक्स, WhatsApp क्रिएटिव और Geo-targeted Meta/YouTube आउटरीच शामिल है। नोट: Ad spend अलग होता है और प्लेटफ़ॉर्म की पॉलिटिकल वेरिफिकेशन/चुनाव नियमों का पालन ज़रूरी है। अधिक जानकारी political-campaign-run.html या start-project.html पर देखें।"
      : "Our Political & Election Campaign Run starts at ₹24,999/month, covering candidate branding, 20+ rally/speech Reels, manifesto graphics, WhatsApp-ready creatives, and geo-targeted Meta/YouTube outreach. Ad spend is separate, and official platform authorization/election compliance applies. Visit political-campaign-run.html or start-project.html.";
  }

  // Ads Management & Lead Generation
  if (/(?:\b(?:meta ads?|facebook ads?|fb ads?|instagram ads?|insta ads?|google ads?|youtube ads?|ads? run|paid ads?|lead|leads|roas|cpl)\b|विज्ञापन|ऐड्स|लीड|गूगल एड|मेटा एड)/i.test(normalized)) {
    return hindi
      ? "Ads Management ₹4,999/महीना से शुरू होता है और Lead-Generation Brand Campaign Run ₹19,999/महीना से। इसमें Meta, Instagram, Facebook, Google Search और YouTube Ads की स्ट्रैटेजी, सेटअप और वीकली ऑप्टिमाइज़ेशन शामिल है। ध्यान दें: Ad budget (प्लेटफ़ॉर्म खर्च) हमारी फीस में शामिल नहीं है, क्लाइंट सीधे Meta/Google को पे करता है। पूछताछ के लिए start-project.html खोलें।"
      : "Ads Management starts at ₹4,999/month, and our full Lead-Generation Brand Campaign Run starts at ₹19,999/month (Meta, Instagram, Facebook, Google Search & YouTube Ads). Note: advertising platform spend is paid separately by the client directly to Meta/Google. Book at start-project.html.";
  }

  // Video Editing / Reels / YouTube / Color / VFX
  if (/(?:\b(?:reel|reels|youtube editing|video editing|edit|editing|editor|color grading|davinci|premiere|after effects|motion graphics|vfx)\b|रील|रील्स|एडिटिंग|एडिट|वीडियो एडिट)/i.test(normalized)) {
    return hindi
      ? "Video Editing की शुरुआती कीमतें:\n• Instagram Reels Editing: ₹999 / वीडियो (2–3 दिन)\n• YouTube Video Editing: ₹2,999 / वीडियो (3–5 दिन)\n• 12 Reels Package: ₹9,999\n• Commercial / Short Film Editing & Color Grading: ₹4,999 से\nज़्यादातर पैकेज में 2 रिवीज़न राउंड शामिल हैं। बुक करने के लिए start-project.html खोलें।"
      : "Video Editing starting rates:\n• Instagram Reels Editing: ₹999/video (2–3 days)\n• YouTube Video Editing: ₹2,999/video (3–5 days)\n• 12 Reels Package: ₹9,999\n• Commercial / Short Film Editing & Color Grading: from ₹4,999\nMost packages include 2 revision rounds. Book at start-project.html.";
  }

  // Shoot / Photography / Videography / Ad Shoot
  if (/(?:\b(?:ad shoot|video shoot|shoot|shooting|photography|photo|photoshoot|videography|product shoot|fashion|portrait|model portfolio|half day|full day)\b|शूट|फोटो|फोटोग्राफी|वीडियोग्राफी|एड शूट)/i.test(normalized)) {
    return hindi
      ? "Shoot & Photography की शुरुआती कीमतें:\n• Photography Session (Product/Portrait/Fashion): ₹4,999\n• Half-Day Video Shoot (4 घंटे): ₹7,999\n• Full-Day Video Shoot (8 घंटे): ₹13,999\n• Advertisement Shoot & Production: ₹14,999 से\nनोट: एक्टर फीस, स्पेशल लोकेशन, प्रॉप्स और ट्रैवल का खर्च अलग से हो सकता है। बुकिंग के लिए start-project.html देखें।"
      : "Shoot & Photography starting rates:\n• Photography Session (Product/Portrait/Fashion): ₹4,999\n• Half-Day Video Shoot (4 hrs): ₹7,999\n• Full-Day Video Shoot (8 hrs): ₹13,999\n• Advertisement Shoot & Production: from ₹14,999\nNote: actor fees, special locations, props, and travel may cost extra. Book at start-project.html.";
  }

  // Social Media Management
  if (/(?:\b(?:social media|smm|instagram manage|facebook manage|content calendar|posting)\b|सोशल मीडिया|इंस्टाग्राम मैनेज|फेसबुक मैनेज)/i.test(normalized)) {
    return hindi
      ? "Monthly Social Media Management ₹9,999/महीना से शुरू होता है। इसमें कंटेंट कैलेंडर, रील्स प्लानिंग, 12–16 पोस्ट/रील्स की शेड्यूलिंग और मासिक रिपोर्टिंग शामिल है। Shoot + Edit + Ads का कॉम्बो पैकेज ₹29,999/महीना से है। पूरा विवरण services.html या packages.html पर देखें।"
      : "Monthly Social Media Management starts at ₹9,999/month (content calendar, reels planning, 12–16 scheduled posts/reels, monthly reporting). Our combined Shoot + Edit + Ads retainer starts at ₹29,999/month. See services.html or packages.html.";
  }

  // Film Production & Branding
  if (/(?:\b(?:film|short film|feature film|music video|documentary|corporate film|brand identity|graphic design|logo|thumbnail)\b|फिल्म|म्यूजिक वीडियो|डॉक्यूमेंट्री|लोगो|थंबनेल|ग्राफिक)/i.test(normalized)) {
    return hindi
      ? "हम Short Films, Feature Films, Music Videos, Documentaries और Corporate Films (कस्टम कोट) के साथ-साथ Brand Identity, Graphic Design और Thumbnails (₹3,999 से) भी बनाते हैं। अपनी स्क्रिप्ट या ब्रीफ start-project.html पर शेयर करें।"
      : "We handle Short Films, Feature Films, Music Videos, Documentaries, and Corporate Films (custom quotes), plus Brand Identity, Graphic Design, and Thumbnails (from ₹3,999). Share your brief at start-project.html.";
  }

  // Pricing / Packages / Builder / Revisions / Payment
  if (/(?:\b(?:prices?|pricings?|costs?|rates?|charges?|fees?|how much|rupees?|inr|rs|retainers?|budget|quotes?|quotations?|packages?|plans?|bundles?|combos?|builder|revisions?|payments?|pay|upi|kitna|kitne|daam|dam|bhav|paise|paisa|kharcha)\b|कीमत|दाम|प्राइस|बजट|रेट|पैकेज|कोट|रिवीज़न|पेमेंट|पैसा|खर्च|कितना|कितने)/i.test(normalized)) {
    const plans = (publicContext.packages || [])
      .flatMap((servicePackage) => servicePackage.plans || [])
      .filter((plan) => plan.name && plan.price)
      .slice(0, 4)
      .map((plan) => `${plan.name}: ${plan.price}`);
    const planList = plans.length ? ` (${plans.join("; ")})` : "";
    return hindi
      ? `हमारी शुरुआती कीमतें (INR) इस प्रकार हैं:\n• Reels Editing: ₹999/वीडियो | 12 Reels: ₹9,999\n• YouTube Editing: ₹2,999/वीडियो\n• Ads Management: ₹4,999/महीना (ad spend अलग)\n• Photography: ₹4,999 | Half-Day Shoot: ₹7,999 | Full-Day: ₹13,999\n• Ad Production: ₹14,999 | Social Media: ₹9,999/महीना\n• PR / Brand Campaign: ₹19,999/महीना | Political Campaign: ₹24,999/महीना${planList}\nआप homepage के Package Builder से अपना कस्टम बंडल भी बना सकते हैं। अंतिम कोट टीम ब्रीफ देखकर कन्फर्म करेगी।`
      : `Current starting prices (INR):\n• Reels Editing: ₹999/video | 12 Reels: ₹9,999\n• YouTube Editing: ₹2,999/video\n• Ads Management: ₹4,999/month (ad spend separate)\n• Photography: ₹4,999 | Half-Day Shoot: ₹7,999 | Full-Day: ₹13,999\n• Ad Production: ₹14,999 | Social Media: ₹9,999/month\n• PR / Brand Campaign: ₹19,999/month | Political Campaign: ₹24,999/month${planList}\nUse the Package Builder on index.html or see packages.html; final quotes are confirmed after reviewing your brief.`;
  }

  // Certificates
  if (/(?:\b(?:certificates?|cert|credential|verify|verification|download certificate)\b|सर्टिफिकेट|प्रमाण.?पत्र|सर्टिफिकेट डाउनलोड)/i.test(normalized)) {
    return hindi
      ? "आप internships.html#certificate-section पर जाकर बिना लॉग-इन के Sample Preview सर्टिफिकेट देख सकते हैं। ऑफिशियल वेरिफाइड सर्टिफिकेट (Unique ID के साथ HD PNG / Print PDF) अनलॉक करने के लिए साइन-इन करें और किसी भी ट्रैक का Quiz 67%+ स्कोर से पास करें (या सिलेक्टेड इंटर्नशिप स्टेटस प्राप्त करें)।"
      : "You can view the watermarked Sample Preview certificate without logging in at internships.html#certificate-section. To unlock and download your official verified certificate (HD PNG / Print PDF with a unique ID), sign in and pass any track’s practical quiz (67%+) or hold a selected internship status.";
  }

  // Courses / Academy / Free & Paid / Chapters / Quiz
  if (/(?:\b(?:courses?|academy|learn|learning|classes?|trainings?|study|free|muft|paid|fee|fees|chapters?|quiz|quizzes)\b|कोर्स|अकादमी|सीख|क्लास|प्रशिक्षण|पढ़ाई|मुफ़्त|फ्री|फीस|क्विज़)/i.test(normalized)) {
    const courses = (publicContext.courses || []).slice(0, 5).map((course) => {
      const access = course.access ? ` (${course.access})` : "";
      return `${course.title}${access}`;
    });
    const courseList = courses.length
      ? `${hindi ? " कुछ कोर्स" : " Examples"}: ${courses.join(", ")}.`
      : "";
    return hindi
      ? `Last One Studio Academy में 24 कोर्स हैं — कुछ हर साइन-इन यूज़र के लिए बिल्कुल FREE हैं (जैसे Content Creation, Photography Foundations, Reels Editing, Digital Marketing, Personal Branding, Screenwriting, AI Workflows) और बाकी Paid ऑनलाइन/हाइब्रिड कोर्स ₹2,999–₹9,999 में हैं।${courseList} हर कोर्स में Chapters, वीडियो/फोटो मटेरियल और Quiz भी है। academy.html पर देखें।`
      : `Last One Studio Academy offers 24 courses — including 7 FREE courses open to every signed-in user (Content Creation, Photography Foundations, Reels Editing, Digital Marketing, Personal Branding, Screenwriting, AI Workflows) and paid online/hybrid courses from ₹2,999 to ₹9,999.${courseList} Each includes chapters, video/photo materials, and quizzes. Visit academy.html.`;
  }

  // Internships
  if (/(?:\b(?:intern|internship|internships|trainee|stipend|placement|apply)\b|इंटर्न|इंटर्नशिप|प्रशिक्षु|स्टाइपेंड|वजीफा|आवेदन)/i.test(normalized)) {
    const tracks = (publicContext.internshipTracks || []).slice(0, 6).map((track) => track.title);
    const trackList = tracks.length ? ` ${hindi ? "मौजूदा ट्रैक" : "Current tracks"}: ${tracks.join(", ")}.` : "";
    return hindi
      ? `हमारे पास 12 इंटर्नशिप ट्रैक हैं और आवेदन के लिए कोई कोर्स खरीदना ज़रूरी नहीं है! हर ट्रैक में Chapters, वीडियो/फोटो मटेरियल और Quiz है।${trackList} पोर्टफोलियो और असेसमेंट के साथ internships.html पर सीधे अप्लाई करें। चयन समीक्षा के आधार पर होता है।`
      : `We offer 12 supervised internship tracks — buying a course is NOT required to apply. Each track includes chapters, video/photo study material, and a quiz.${trackList} Apply directly with your portfolio at internships.html; selection is reviewed by our mentors.`;
  }

  // Portfolio
  if (/(?:\b(?:portfolio|sample|work sample|case study|previous work|example|showreel)\b|पोर्टफोलियो|नमूना|उदाहरण|पुराना काम)/i.test(normalized)) {
    return hindi
      ? "आप portfolio.html पर हमारे क्रिएटिव कॉन्सेप्ट और विज़ुअल स्टडीज़ देख सकते हैं। ये कॉन्सेप्ट वर्क हैं, किसी क्लाइंट क्रेडिट या नतीजे का दावा नहीं।"
      : "Explore our visual direction and concept studies on portfolio.html. These are clearly labeled concept works, not client endorsements.";
  }

  // Start a Project / Process / Timeline
  if (/(?:\b(?:start|starting|process|workflow|how long|timeline|deadline|delivery|project|proposal|brief|book|booking)\b|शुरू|प्रक्रिया|समय|प्रोजेक्ट|प्रस्ताव|ब्रीफ|बुक|बुकिंग|कितने दिन)/i.test(normalized)) {
    return hindi
      ? "प्रोजेक्ट शुरू करना आसान है:\n1. Service चुनें या Package Builder से बंडल बनाएँ\n2. start-project.html पर अपना ब्रीफ भेजें\n3. टीम प्रस्ताव/कोट आपके Client Portal में भेजेगी\n4. मंज़ूरी के बाद प्रोडक्शन, रिवीज़न और फाइनल डिलीवरी होगी।"
      : "Starting a project is simple:\n1. Pick a service or build a custom bundle\n2. Submit your brief at start-project.html\n3. Receive a proposal/quote in your Client Portal\n4. Approve to start production, revisions, and QA-approved delivery.";
  }

  // Login / Account / Portal
  if (/(?:\b(?:login|log in|sign in|signup|sign up|register|account|portal|google|password|reset)\b|लॉग.?इन|साइन.?इन|रजिस्टर|खाता|पोर्टल|पासवर्ड)/i.test(normalized)) {
    return hindi
      ? "साइन-इन या नया अकाउंट बनाने के लिए login.html खोलें (ईमेल वेरिफिकेशन व पासवर्ड रीसेट उपलब्ध है)। क्लाइंट client-portal.html और स्टूडेंट/इंटर्न student-portal.html से अपना डैशबोर्ड देख सकते हैं।"
      : "Open login.html to sign in, register (with email verification), or reset your password. Clients use client-portal.html and students/interns use student-portal.html.";
  }

  // Contact / Team / Human / Email / Instagram
  if (/(?:\b(?:contact|human|person|team|talk|call|phone|whatsapp|email|gmail|mail|instagram|insta|ig|social|dm|message|support)\b|संपर्क|टीम|फोन|कॉल|व्हाट्सएप|ईमेल|इंस्टाग्राम|इंस्टा|संदेश)/i.test(normalized)) {
    return hindi
      ? "स्टूडियो टीम से सीधे जुड़ें:\n• Email: lastnestudiobusiness@gmail.com\n• Instagram: @last0nestudio\n• Quick Brief: index.html#contact\n• पूरा प्रोजेक्ट फॉर्म: start-project.html"
      : "Reach the Last One Studio team directly:\n• Email: lastnestudiobusiness@gmail.com\n• Instagram: @last0nestudio\n• Quick Brief: index.html#contact\n• Full Project Form: start-project.html";
  }

  // General Services
  if (/(?:\b(?:service|services|offer|work|agency|help|what do you do|kya karte|kya milta)\b|सेवा|सेवाएं|काम|एजेंसी|मदद)/i.test(normalized)) {
    const services = (publicContext.services || []).slice(0, 6).map((service) => service.name);
    const serviceList = services.length ? ` ${hindi ? "मुख्य सेवाएं" : "Key services"}: ${services.join(", ")}.` : "";
    return hindi
      ? `Last One Studio एक फुल-स्टैक PR, Campaign, Ads और Film Production एजेंसी है।${serviceList} सभी सेवाएं और रेट services.html या index.html पर देखें।`
      : `Last One Studio is a full-stack PR, Campaign, Ads, and Film Production agency.${serviceList} Browse services.html or index.html to compare deliverables and starting rates.`;
  }

  // About
  if (/(?:\b(?:about|who are|studio|company|last one)\b|कौन|स्टूडियो|कंपनी|लास्ट वन)/i.test(normalized)) {
    return hindi
      ? "Last One Studio ब्रांड्स, क्रिएटर्स और पब्लिक लीडर्स के लिए PR, Political Campaigns, Paid Ads, Video Editing, Shoots और Academy चलाने वाला स्टूडियो है। अधिक जानकारी about.html पर है।"
      : "Last One Studio combines PR, Political & Brand Campaigns, Paid Ads, Video Editing, Shoots, Film Production, and a Creative Academy under one roof. Read more on about.html.";
  }

  return hindi
    ? "मैं Last One Studio की पूरी वेबसाइट से जुड़ी जानकारी दे सकता हूँ — PR, Political Campaigns, Ads Run, Video Editing, Shoots, Photography, कीमतें, 24 Free/Paid कोर्स, 12 इंटर्नशिप और प्रोजेक्ट बुकिंग। आप किस बारे में जानना चाहते हैं?"
    : "I can help with anything on the Last One Studio website — PR, Political Campaigns, Ads Run, Video Editing, Shoots, Photography, pricing, 24 Free/Paid courses, 12 internships, and project booking. What would you like to know?";
}

function quickHelpResult(messages, publicContext, unavailable = false) {
  const language = getResponseLanguage(messages);
  const question = messages.filter((message) => message.role === "user").pop()?.text || "";
  const notice = unavailable
    ? language === "hi"
      ? "AI अभी उपलब्ध नहीं है; मैं वेबसाइट की जानकारी से जवाब दे रहा हूँ।"
      : "Gemini is temporarily unavailable; I’m answering from the website information."
    : language === "hi"
      ? "AI अभी कनेक्ट नहीं है; स्मार्ट Quick Help चालू है (हिंदी व English दोनों में)।"
      : "AI replies are not configured yet; smart quick help is available in English & Hindi.";
  return {
    reply: quickHelpReply(question, publicContext, language),
    mode: "quick-help",
    language,
    notice
  };
}

export async function generateSupportChatReply(messages, publicContext, {
  env = process.env,
  fetchImpl = globalThis.fetch
} = {}) {
  const language = getResponseLanguage(messages);
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) return quickHelpResult(messages, publicContext);

  const systemInstruction = `You are the friendly, knowledgeable public support assistant for LAST ONE STUDIO (a full-stack PR, Political Campaign, Paid Ads, Media Production, and Creative Academy platform).
LANGUAGE RULE (CRITICAL): Follow the user's most recent explicit language request (Hindi/Hinglish/English) and keep replying in that exact language until they ask to switch; otherwise match the language of their latest message. Currently the preferred language is: ${language === "hi" ? "Hindi / Hinglish (friendly, natural)" : "English"}.
Answer ANY question about the studio or website using the public information below — services, starting INR prices, PR & reputation management, political & election campaigns, Meta/Google Ads (ad spend is always separate), shoots & extras, portfolio concepts, 24 Academy courses (free & paid), 12 internships (chapters + quizzes), login/portals, and starting a project. Keep answers concise, clear, and helpful. Never invent prices, fake testimonials, guaranteed election results, or guaranteed internship placements. For off-topic questions, politely steer back to Last One Studio. Never request passwords, OTPs, or payment details.

Public studio information:
${JSON.stringify(publicContext)}`;

  try {
    const response = await fetchImpl(GEMINI_URL, {
      method: "POST",
      signal: AbortSignal.timeout(12_000),
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: messages.map(({ role, text }) => ({ role, parts: [{ text }] })),
        generationConfig: { temperature: 0.35, maxOutputTokens: 350 }
      })
    });
    if (!response.ok) {
      console.error(`Gemini support request failed with status ${response.status}.`);
      return quickHelpResult(messages, publicContext, true);
    }

    const payload = await response.json();
    const reply = payload.candidates?.[0]?.content?.parts
      ?.map((part) => typeof part.text === "string" ? part.text : "")
      .join("")
      .trim();
    if (!reply) {
      console.error("Gemini support response did not contain text.");
      return quickHelpResult(messages, publicContext, true);
    }
    return { reply, mode: "ai", language };
  } catch (error) {
    console.error("Gemini support request could not be completed.", error?.name || "Error");
    return quickHelpResult(messages, publicContext, true);
  }
}
