(function () {
  const storageKey = "cpccPublicLanguage";
  const translations = {
    "About": "हमारे बारे में",
    "About CPCC": "सीपीसीसी के बारे में",
    "About us": "हमारे बारे में",
    "Announcements": "घोषणाएँ",
    "Announcements & institute": "घोषणाएँ और संस्थान",
    "Contact us": "संपर्क करें",
    "Ask the institute about current school, degree, and competitive exam batches.": "वर्तमान स्कूल, डिग्री और प्रतियोगी परीक्षा बैचों के बारे में संस्थान से पूछें।",
    "Ask about degree courses →": "डिग्री पाठ्यक्रमों के बारे में पूछें →",
    "Ask about exam preparation →": "परीक्षा की तैयारी के बारे में पूछें →",
    "Ask about school courses →": "स्कूल पाठ्यक्रमों के बारे में पूछें →",
    "Ask about skill programmes →": "कौशल कार्यक्रमों के बारे में पूछें →",
    "Batch information": "बैच की जानकारी",
    "Bazar Chowk, Urkura": "बाज़ार चौक, उरकुरा",
    "Browse official public resources and existing CPCC files. Categories without a verified resource are clearly marked.": "आधिकारिक सार्वजनिक संसाधन और सीपीसीसी की मौजूदा फ़ाइलें देखें। जिन श्रेणियों में सत्यापित सामग्री नहीं है, उन्हें स्पष्ट रूप से चिह्नित किया गया है।",
    "Birgaon and Urkura": "बिरगांव और उरकुरा",
    "Birgaon · Urkura": "बिरगांव · उरकुरा",
    "Branch 2 · Urkura": "शाखा 2 · उरकुरा",
    "Call CPCC": "सीपीसीसी को कॉल करें",
    "Career Point Coaching Classes provides learning support across school and board subjects, degree programmes, competitive examinations, and personal development.": "कैरियर पॉइंट कोचिंग क्लासेस स्कूल एवं बोर्ड विषयों, डिग्री कार्यक्रमों, प्रतियोगी परीक्षाओं और व्यक्तिगत विकास में शिक्षण सहायता प्रदान करता है।",
    "Classes 5th–10th, classes 11th–12th, all subjects, PCMB, and Commerce.": "कक्षा 5वीं–10वीं, कक्षा 11वीं–12वीं, सभी विषय, पीसीएमबी और कॉमर्स।",
    "Class schedules are shared by CPCC": "कक्षा का समय सीपीसीसी द्वारा साझा किया जाता है",
    "Concept learning, practice, revision, and guidance.": "अवधारणाओं की समझ, अभ्यास, पुनरावृत्ति और मार्गदर्शन।",
    "Contact": "संपर्क",
    "CPCC · Birgaon and Urkura": "सीपीसीसी · बिरगांव और उरकुरा",
    "Contact CPCC": "सीपीसीसी से संपर्क करें",
    "Contact the coaching centre for current batch timings.": "वर्तमान बैच समय के लिए कोचिंग सेंटर से संपर्क करें।",
    "Contact the coaching centre for current batch updates, schedules, and admissions information. Student-specific notices are available after login.": "वर्तमान बैच अपडेट, समय-सारणी और प्रवेश जानकारी के लिए कोचिंग सेंटर से संपर्क करें। छात्र-विशिष्ट सूचनाएँ लॉगिन के बाद उपलब्ध हैं।",
    "Contact the coaching centre for course information and batch updates.": "पाठ्यक्रम की जानकारी और बैच अपडेट के लिए कोचिंग सेंटर से संपर्क करें।",
    "Education Psychology · Elementary Education · B.Sc": "शिक्षा मनोविज्ञान · प्रारंभिक शिक्षा · बी.एससी",
    "For current result information, please contact the institute directly.": "वर्तमान परिणाम जानकारी के लिए सीधे संस्थान से संपर्क करें।",
    "Individual student scores are not displayed publicly. For current result information, please contact the institute directly.": "व्यक्तिगत छात्र परिणाम सार्वजनिक रूप से प्रदर्शित नहीं किए जाते। वर्तमान परिणाम जानकारी के लिए सीधे संस्थान से संपर्क करें।",
    "For course information and batch updates, contact the coaching centre.": "पाठ्यक्रम की जानकारी और बैच अपडेट के लिए कोचिंग सेंटर से संपर्क करें।",
    "GATE in Mathematics 2022 · M.Sc · B.Sc": "गणित में गेट 2022 · एम.एससी · बी.एससी",
    "IIT-JAM, IIT-JEE, NEET, PET/PAT, CUET, and government exam preparation.": "आईआईटी-जैम, आईआईटी-जेईई, नीट, पीईटी/पीएटी, सीयूईटी और सरकारी परीक्षाओं की तैयारी।",
    "Locations": "स्थान",
    "Managing Director & Co-founder": "प्रबंध निदेशक एवं सह-संस्थापक",
    "Programme areas below are based on the courses listed in the existing CPCC website.": "नीचे दिए गए कार्यक्रम मौजूदा सीपीसीसी वेबसाइट पर सूचीबद्ध पाठ्यक्रमों पर आधारित हैं।",
    "Registration submitted. Your LMS login will be available after CPCC approves your account.": "पंजीकरण भेज दिया गया है। सीपीसीसी द्वारा खाते को स्वीकृति देने के बाद एलएमएस लॉगिन उपलब्ध होगा।",
    "Right guidance, better education, brighter future. Explore CPCC programmes for school, college, and competitive exam preparation.": "सही मार्गदर्शन, बेहतर शिक्षा, उज्ज्वल भविष्य। स्कूल, कॉलेज और प्रतियोगी परीक्षा की तैयारी के लिए सीपीसीसी कार्यक्रम देखें।",
    "Serving learners in Birgaon and Urkura.": "बिरगांव और उरकुरा के विद्यार्थियों के लिए।",
    "Sign in to access your student dashboard, learning resources, payments, and account details.": "अपने छात्र डैशबोर्ड, शिक्षण सामग्री, भुगतान और खाते की जानकारी के लिए लॉगिन करें।",
    "Student results stay private": "छात्रों के परिणाम गोपनीय रहते हैं",
    "Student-specific notices are available after login.": "छात्र-विशिष्ट सूचनाएँ लॉगिन के बाद उपलब्ध हैं।",
    "The coaching centre has not published an upcoming live class yet.": "कोचिंग सेंटर ने अभी आगामी लाइव कक्षा प्रकाशित नहीं की है।",
    "Undergraduate & Postgraduate": "स्नातक एवं स्नातकोत्तर",
    "Updates": "अपडेट",
    "View or download PDF": "पीडीएफ देखें या डाउनलोड करें",
    "Create a student account": "छात्र खाता बनाएँ",
    "Create student account": "छात्र खाता बनाएँ",
    "Director & Founder": "निदेशक एवं संस्थापक",
    "Explore Courses": "पाठ्यक्रम देखें",
    "Explore learning resources": "शिक्षण सामग्री देखें",
    "Faculty": "शिक्षक",
    "Find a programme that fits your path": "अपने लक्ष्य के अनुसार कार्यक्रम चुनें",
    "Free study materials": "निःशुल्क अध्ययन सामग्री",
    "Get in touch": "संपर्क करें",
    "Guidance from the CPCC team": "सीपीसीसी टीम से मार्गदर्शन",
    "Guidance that supports every next step.": "हर अगले कदम के लिए मार्गदर्शन।",
    "Learn with purpose": "उद्देश्य के साथ सीखें",
    "Language": "भाषा",
    "First name *": "पहला नाम *",
    "Last name *": "उपनाम *",
    "Username *": "यूज़रनेम *",
    "Username": "यूज़रनेम",
    "Email *": "ईमेल *",
    "Email": "ईमेल",
    "Mobile number": "मोबाइल नंबर",
    "Course *": "पाठ्यक्रम *",
    "Select a course": "पाठ्यक्रम चुनें",
    "School & Boards": "स्कूल एवं बोर्ड",
    "College": "कॉलेज",
    "Competitive & Entrance": "प्रतियोगी एवं प्रवेश परीक्षाएँ",
    "Skills": "कौशल",
    "City": "शहर",
    "Gender": "लिंग",
    "Prefer not to say": "बताना नहीं चाहते",
    "Female": "महिला",
    "Male": "पुरुष",
    "Other": "अन्य",
    "Date of birth": "जन्म तिथि",
    "Password *": "पासवर्ड *",
    "Confirm password *": "पासवर्ड की पुष्टि करें *",
    "Confirm password": "पासवर्ड की पुष्टि करें",
    "3–30 letters, numbers, dots, underscores, or hyphens.": "3–30 अक्षर, अंक, बिंदु, अंडरस्कोर या हाइफ़न।",
    "Use at least 10 characters.": "कम-से-कम 10 अक्षरों का उपयोग करें।",
    "Fields marked * are required.": "* से चिह्नित फ़ील्ड भरना आवश्यक है।",
    "Submit registration": "पंजीकरण भेजें",
    "Submitting…": "भेजा जा रहा है…",
    "Go to Student Login": "छात्र लॉगिन पर जाएँ",
    "Passwords do not match.": "पासवर्ड मेल नहीं खाते।",
    "Reset link is missing. Request a new one.": "रीसेट लिंक उपलब्ध नहीं है। नया लिंक माँगें।",
    "Contact the CPCC owner or teacher to retrieve your assigned username.": "अपना यूज़रनेम पाने के लिए सीपीसीसी संचालक या शिक्षक से संपर्क करें।",
    "Contact the CPCC owner or teacher to reset your password.": "पासवर्ड रीसेट करने के लिए सीपीसीसी संचालक या शिक्षक से संपर्क करें।",
    "Could not connect to the server. Make sure npm.cmd start is running.": "सर्वर से कनेक्ट नहीं हो सका। सुनिश्चित करें कि npm.cmd start चल रहा है।",
    "Could not reach the CPCC server. Please try again.": "सीपीसीसी सर्वर तक नहीं पहुँचा जा सका। कृपया फिर से प्रयास करें।",
    "Could not connect to CPCC. Make sure the Node.js server is running.": "सीपीसीसी से कनेक्ट नहीं हो सका। सुनिश्चित करें कि Node.js सर्वर चल रहा है।",
    "Skills & Personal Growth": "कौशल एवं व्यक्तिगत विकास",
    "B.Sc., M.Sc., B.Tech Mathematics, B.Com., M.Com., BBA, and BCA support.": "बी.एससी., एम.एससी., बी.टेक गणित, बी.कॉम., एम.कॉम., बीबीए और बीसीए में सहायता।",
    "Spoken English, English grammar, personality development, and career counselling.": "स्पोकन इंग्लिश, अंग्रेज़ी व्याकरण, व्यक्तित्व विकास और करियर परामर्श।",
    "Names and roles shown here come from the existing institute website.": "यहाँ दिए गए नाम और भूमिकाएँ संस्थान की मौजूदा वेबसाइट से ली गई हैं।",
    "NCERT Textbooks (Classes I-XII)": "एनसीईआरटी पाठ्यपुस्तकें (कक्षा 1-12)",
    "Browse the official NCERT textbook portal by class and subject. Available books can be viewed or downloaded from NCERT.": "आधिकारिक एनसीईआरटी पाठ्यपुस्तक पोर्टल पर कक्षा और विषय के अनुसार सामग्री देखें। उपलब्ध पुस्तकों को एनसीईआरटी से पढ़ा या डाउनलोड किया जा सकता है।",
    "CBSE Academic Resources": "सीबीएसई शैक्षणिक संसाधन",
    "Official CBSE academic portal. Browse its current curriculum and publication indexes for available computer-related resources.": "आधिकारिक सीबीएसई शैक्षणिक पोर्टल। उपलब्ध कंप्यूटर संबंधी संसाधनों के लिए वर्तमान पाठ्यक्रम और प्रकाशन सूची देखें।",
    "CBSE CCT Weekly Practice": "सीबीएसई सीसीटी साप्ताहिक अभ्यास",
    "A weekly practice resource linked from CBSE Academic and hosted on DIKSHA.": "सीबीएसई अकादमिक से जुड़ा और दीक्षा पर उपलब्ध साप्ताहिक अभ्यास संसाधन।",
    "National Test Abhyas": "नेशनल टेस्ट अभ्यास",
    "National Testing Agency practice platform with exam-level mock tests for engineering and medical preparation.": "राष्ट्रीय परीक्षा एजेंसी का अभ्यास मंच, जिसमें इंजीनियरिंग और मेडिकल तैयारी के लिए परीक्षा-स्तर के मॉक टेस्ट उपलब्ध हैं।",
    "DIKSHA Learning Library": "दीक्षा शिक्षण पुस्तकालय",
    "Browse the Ministry of Education's digital learning platform for textbooks, videos and interactive learning resources.": "पाठ्यपुस्तकों, वीडियो और इंटरैक्टिव शिक्षण संसाधनों के लिए शिक्षा मंत्रालय का डिजिटल शिक्षण मंच देखें।",
    "Existing CPCC SSC PDF": "सीपीसीसी की मौजूदा एसएससी पीडीएफ",
    "An SSC preparation PDF already included in the CPCC website files.": "सीपीसीसी वेबसाइट फ़ाइलों में पहले से शामिल एसएससी तैयारी पीडीएफ।",
    "Source: NCERT": "स्रोत: एनसीईआरटी",
    "Source: CBSE Academic": "स्रोत: सीबीएसई अकादमिक",
    "Source: CBSE Academic / DIKSHA": "स्रोत: सीबीएसई अकादमिक / दीक्षा",
    "Source: National Testing Agency": "स्रोत: राष्ट्रीय परीक्षा एजेंसी",
    "Source: DIKSHA / Ministry of Education": "स्रोत: दीक्षा / शिक्षा मंत्रालय",
    "Source: CPCC website": "स्रोत: सीपीसीसी वेबसाइट",
    "Live Classes": "लाइव कक्षाएँ",
    "Live classes": "लाइव कक्षाएँ",
    "Login": "लॉगिन",
    "Main Branch · Birgaon": "मुख्य शाखा · बिरगांव",
    "Materials": "अध्ययन सामग्री",
    "Meet the faculty": "शिक्षकों से मिलें",
    "Near Nagar Nigam Office, Birgaon": "नगर निगम कार्यालय के पास, बिरगांव",
    "New registrations need CPCC admin approval before LMS access is enabled.": "एलएमएस की सुविधा शुरू होने से पहले नए पंजीकरण के लिए सीपीसीसी व्यवस्थापक की स्वीकृति आवश्यक है।",
    "No public live-class schedule is configured on this page. Contact the coaching centre for current batch timings. Enrolled students can sign in to check their learning portal.": "इस पृष्ठ पर सार्वजनिक लाइव-कक्षा समय-सारणी उपलब्ध नहीं है। वर्तमान बैच समय के लिए कोचिंग सेंटर से संपर्क करें। नामांकित छात्र अपने लर्निंग पोर्टल के लिए लॉगिन कर सकते हैं।",
    "Our courses": "हमारे पाठ्यक्रम",
    "Our existing programme information highlights concept-building, regular practice, revision, doubt-clearing, and personal mentorship.": "उपलब्ध कार्यक्रम जानकारी में अवधारणाओं की समझ, नियमित अभ्यास, पुनरावृत्ति, शंकाओं का समाधान और व्यक्तिगत मार्गदर्शन शामिल हैं।",
    "Our branches": "हमारी शाखाएँ",
    "Our responsibility.": "हमारी ज़िम्मेदारी।",
    "Open location →": "स्थान देखें →",
    "Password": "पासवर्ड",
    "Phone & WhatsApp": "फोन और व्हाट्सऐप",
    "Public website": "सार्वजनिक वेबसाइट",
    "Register interest": "रुचि दर्ज करें",
    "Results": "परिणाम",
    "Results & achievements": "परिणाम और उपलब्धियाँ",
    "Right Guidance, Better Education, Brighter Future.": "सही मार्गदर्शन, बेहतर शिक्षा, उज्ज्वल भविष्य।",
    "“Right Guidance, Better Education, Brighter Future.”": "“सही मार्गदर्शन, बेहतर शिक्षा, उज्ज्वल भविष्य।”",
    "School Foundation & Boards": "स्कूल आधार एवं बोर्ड",
    "Sign Up": "साइन अप",
    "Sign in": "लॉगिन करें",
    "Sign in to continue to your CPCC learning dashboard.": "अपने सीपीसीसी लर्निंग डैशबोर्ड पर जाने के लिए लॉगिन करें।",
    "Speak with the coaching centre": "कोचिंग सेंटर से बात करें",
    "Stay connected with CPCC": "सीपीसीसी से जुड़े रहें",
    "Student Login": "छात्र लॉगिन",
    "Student login": "छात्र लॉगिन",
    "Student portal": "छात्र पोर्टल",
    "Study Materials": "अध्ययन सामग्री",
    "Submit your details for CPCC admin approval. LMS access stays disabled until approval.": "सीपीसीसी व्यवस्थापक की स्वीकृति के लिए अपना विवरण भेजें। स्वीकृति तक एलएमएस की सुविधा बंद रहेगी।",
    "Teacher Login": "शिक्षक लॉगिन",
    "Visit or contact CPCC": "सीपीसीसी आएँ या संपर्क करें",
    "WhatsApp": "व्हाट्सऐप",
    "You need help?": "क्या आपको सहायता चाहिए?",
    "Your goal.": "आपका लक्ष्य।",
    "Career Point Coaching Classes": "कैरियर पॉइंट कोचिंग क्लासेस",
    "Competitive & Entrance Exams": "प्रतियोगी एवं प्रवेश परीक्षाएँ",
    "Courses": "पाठ्यक्रम",
    "English": "अंग्रेज़ी",
    "General Knowledge": "सामान्य ज्ञान",
    "Mathematics": "गणित",
    "Physics": "भौतिकी",
    "Chemistry": "रसायन विज्ञान",
    "Biology": "जीव विज्ञान",
    "Computer Science": "कंप्यूटर विज्ञान",
    "Previous Year Question Papers": "पिछले वर्षों के प्रश्नपत्र",
    "Reasoning": "तर्कशक्ति",
    "Practice Sets": "अभ्यास सेट",
    "Mock Tests": "मॉक टेस्ट",
    "Notes & Reference Materials": "नोट्स एवं संदर्भ सामग्री",
    "All categories": "सभी श्रेणियाँ",
    "Search study materials": "अध्ययन सामग्री खोजें",
    "Search materials or sources": "सामग्री या स्रोत खोजें",
    "Open resource": "संसाधन खोलें",
    "No verified resources are available for this search yet.": "इस खोज के लिए अभी कोई सत्यापित संसाधन उपलब्ध नहीं है।",
    "No verified public resources are available yet.": "अभी कोई सत्यापित सार्वजनिक संसाधन उपलब्ध नहीं है।",
    "Forgot username?": "यूज़रनेम भूल गए?",
    "Forgot password?": "पासवर्ड भूल गए?",
    "Username, email or mobile": "यूज़रनेम, ईमेल या मोबाइल",
    "Reset password": "पासवर्ड रीसेट करें",
    "New password (at least 10 characters)": "नया पासवर्ड (कम-से-कम 10 अक्षर)",
    "Confirm new password": "नए पासवर्ड की पुष्टि करें",
    "Update password": "पासवर्ड अपडेट करें",
    "Admin Login": "व्यवस्थापक लॉगिन",
    "Admin login": "व्यवस्थापक लॉगिन",
    "हिन्दी": "हिन्दी"
  };

  const originalText = new WeakMap();
  const originalAttributes = new WeakMap();
  let language = "en";

  function getSavedLanguage() {
    try {
      return localStorage.getItem(storageKey) === "hi" ? "hi" : "en";
    } catch (error) {
      console.warn("Could not read the saved language preference:", error);
      return "en";
    }
  }

  function translateTextNodes() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || /^(SCRIPT|STYLE|NOSCRIPT)$/i.test(parent.tagName)) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    let node;
    while ((node = walker.nextNode())) {
      let record = originalText.get(node);
      if (!record) {
        record = { source: node.nodeValue, translated: null };
        originalText.set(node, record);
      } else if (node.nodeValue !== record.translated && node.nodeValue !== record.source) {
        record.source = node.nodeValue;
        record.translated = null;
      }

      const source = record.source.trim();
      const resourceCount = source.match(/^(\d+) verified resources? available\.$/);
      const resourceLoadError = source.match(/^(\d+) (?:verified resources? available\.|सत्यापित संसाधन उपलब्ध।) Admin-added resources could not be loaded\.$/);
      const translated = language !== "hi" ? null : resourceCount
        ? `${resourceCount[1]} सत्यापित संसाधन उपलब्ध।`
        : resourceLoadError
          ? `${resourceLoadError[1]} सत्यापित संसाधन उपलब्ध। अतिरिक्त व्यवस्थापक सामग्री लोड नहीं हो सकी।`
          : translations[source];
      if (!source || (!translated && language === "hi")) continue;
      const whitespace = record.source.match(/^(\s*)([\s\S]*?)(\s*)$/);
      const replacement = translated
        ? `${whitespace[1]}${translated}${whitespace[3]}`
        : record.source;
      if (node.nodeValue !== replacement) node.nodeValue = replacement;
      record.translated = translated ? replacement : null;
    }
  }

  function translateAttributes() {
    document.querySelectorAll("[placeholder], [title], [aria-label], img[alt]").forEach(element => {
      let originals = originalAttributes.get(element);
      if (!originals) {
        originals = {};
        originalAttributes.set(element, originals);
      }

      ["placeholder", "title", "aria-label", "alt"].forEach(attribute => {
        if (!element.hasAttribute(attribute)) return;
        if (!(attribute in originals)) originals[attribute] = element.getAttribute(attribute);
        const source = originals[attribute];
        const translated = language === "hi" ? translations[source] : null;
        element.setAttribute(attribute, translated || source);
      });
    });
  }

  function applyLanguage(nextLanguage, persist) {
    language = nextLanguage === "hi" ? "hi" : "en";
    document.documentElement.lang = language;
    document.querySelectorAll("[data-language-selector]").forEach(selector => {
      selector.value = language;
    });
    translateTextNodes();
    translateAttributes();

    if (persist) {
      try {
        localStorage.setItem(storageKey, language);
      } catch (error) {
        console.warn("Could not save the language preference:", error);
      }
    }
  }

  document.addEventListener("change", event => {
    if (event.target.matches("[data-language-selector]")) {
      applyLanguage(event.target.value, true);
    }
  });

  const observer = new MutationObserver(() => {
    translateTextNodes();
    translateAttributes();
  });

  function initialize() {
    document.querySelectorAll("[data-language-selector]").forEach(selector => {
      selector.value = getSavedLanguage();
    });
    applyLanguage(getSavedLanguage(), false);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
