export type InformationPageId = 'help' | 'privacy' | 'terms' | 'community-guidelines';
type Copy = readonly [string, string];
type Section = { title: Copy; paragraphs: Copy[] };
export const informationPages: Record<InformationPageId, { title: Copy; sections: Section[] }> = {
  help: {
    title: ['Help & contact', 'मदद और संपर्क'],
    sections: [
      {
        title: ['Talk to Aaspaas Support', 'आसपास सपोर्ट से संपर्क करें'],
        paragraphs: [
          [
            'Email us about sign-in, your account, privacy, deletion, or a moderation decision. Include a short description and the relevant group/person name. Never send your password, Google sign-in code or identity documents.',
            'लॉगिन, अकाउंट, गोपनीयता, अकाउंट हटाने या मॉडरेशन के फैसले के बारे में हमें ईमेल करें। समस्या और संबंधित ग्रुप/व्यक्ति का नाम बताएं। पासवर्ड, Google लॉगिन कोड या पहचान के दस्तावेज़ न भेजें।',
          ],
          [
            'For a problem with a person, group or message, use its Report option. Authorized moderators can review the reported content. Reporting does not automatically block someone.',
            'किसी व्यक्ति, ग्रुप या मैसेज से समस्या हो तो उसका रिपोर्ट विकल्प इस्तेमाल करें। अधिकृत मॉडरेटर रिपोर्ट किया गया कंटेंट देख सकते हैं। रिपोर्ट करने से कोई अपने आप ब्लॉक नहीं होता।',
          ],
        ],
      },
      {
        title: ['Your controls', 'आपके विकल्प'],
        paragraphs: [
          [
            'In Settings you can change language and appearance, manage your profile, or review account deletion. Personal discovery is optional. Private chat opens after a connection is accepted.',
            'सेटिंग्स में भाषा और थीम बदलें, प्रोफ़ाइल संभालें या अकाउंट हटाने का असर देखें। लोगों में दिखना आपकी पसंद है। निजी चैट कनेक्शन स्वीकार होने के बाद खुलती है।',
          ],
          [
            'Blocking affects personal connections. It does not hide shared-group messages. Group members can read earlier messages, including messages sent before they joined.',
            'ब्लॉक करने का असर निजी कनेक्शन पर होता है। साझा ग्रुप के मैसेज नहीं छिपते। ग्रुप के सदस्य जुड़ने से पहले भेजे गए मैसेज भी पढ़ सकते हैं।',
          ],
        ],
      },
    ],
  },
  privacy: {
    title: ['Privacy', 'गोपनीयता'],
    sections: [
      {
        title: ['Information we use', 'हम कौन-सी जानकारी इस्तेमाल करते हैं'],
        paragraphs: [
          [
            'Google sign-in provides your account identifier, verified email and name. We store your profile name, entered town/village and district, interests, private birthday, and any optional gender, discovery preferences and introduction you choose to add. The app does not request your GPS location or home address.',
            'Google लॉगिन से अकाउंट पहचान, सत्यापित ईमेल और नाम मिलता है। हम प्रोफ़ाइल का नाम, आपके भरे हुए शहर/गाँव और ज़िले, रुचियाँ, निजी जन्म तिथि और आपकी चुनी हुई वैकल्पिक जेंडर, खोज की पसंद और परिचय रखते हैं। ऐप GPS लोकेशन या घर का पता नहीं मांगता।',
          ],
          [
            'These details support login, age eligibility, local discovery and shared interests. Groups, memberships, connection requests and text messages are stored to deliver conversations. Reports, review notes and actions support moderation. Session records keep you signed in securely.',
            'इन जानकारियों से लॉगिन, उम्र की पात्रता, लोकल खोज और साझा रुचियों की सुविधाएँ चलती हैं। बातचीत के लिए ग्रुप, सदस्यता, कनेक्शन अनुरोध और टेक्स्ट मैसेज रखे जाते हैं। रिपोर्ट, समीक्षा नोट और कार्रवाइयाँ मॉडरेशन में मदद करती हैं। सेशन रिकॉर्ड सुरक्षित लॉगिन बनाए रखते हैं।',
          ],
        ],
      },
      {
        title: ['Who can see what', 'कौन क्या देख सकता है'],
        paragraphs: [
          [
            'Your full birthday, email and connection preferences are not public profile fields. If you opt into discovery, eligible adults can see your name, calculated age, area, interests, introduction and optional gender. Accepted connections can read their private conversation.',
            'पूरी जन्म तिथि, ईमेल और कनेक्शन की पसंद सार्वजनिक प्रोफ़ाइल का हिस्सा नहीं हैं। लोगों में दिखना चुनने पर पात्र वयस्क आपका नाम, गणना की गई उम्र, इलाका, रुचियाँ, परिचय और वैकल्पिक जेंडर देख सकते हैं। स्वीकार किए गए कनेक्शन अपनी निजी बातचीत पढ़ सकते हैं।',
          ],
          [
            'Group descriptions are publicly browsable. Group members can read earlier group history. Authorized moderators can see reported content and notes. Chat uses access controls; it is not end-to-end encrypted.',
            'ग्रुप का विवरण सार्वजनिक रूप से देखा जा सकता है। सदस्य ग्रुप की पुरानी बातचीत पढ़ सकते हैं। अधिकृत मॉडरेटर रिपोर्ट किया गया कंटेंट और नोट देख सकते हैं। चैट में पहुँच के नियम लागू हैं; यह एंड-टू-एंड एन्क्रिप्टेड नहीं है।',
          ],
        ],
      },
      {
        title: ['Device preferences and choices', 'डिवाइस की पसंद और आपके विकल्प'],
        paragraphs: [
          [
            'Login uses session cookies. Language and theme choices are saved on your device. The app currently has no advertising tracker or third-party analytics SDK. Names and messages are not sent to a translation service when you change language.',
            'लॉगिन में सेशन कुकी इस्तेमाल होती हैं। भाषा और थीम की पसंद डिवाइस पर सेव होती हैं। ऐप में अभी विज्ञापन ट्रैकर या थर्ड-पार्टी एनालिटिक्स SDK नहीं है। भाषा बदलने पर नाम और मैसेज किसी अनुवाद सेवा को नहीं भेजे जाते।',
          ],
          [
            'You can edit your profile, turn off discovery, block/remove personal connections, leave joined groups and review account deletion in Settings. Account deletion also affects your created groups and messages; review the confirmation screen before continuing.',
            'प्रोफ़ाइल बदलें, लोगों में दिखना बंद करें, निजी कनेक्शन ब्लॉक/हटाएँ, जुड़े हुए ग्रुप छोड़ें और सेटिंग्स में अकाउंट हटाने का असर देखें। अकाउंट हटाने से आपके बनाए ग्रुप और मैसेज पर भी असर पड़ता है; आगे बढ़ने से पहले पुष्टि स्क्रीन पढ़ें।',
          ],
        ],
      },
      {
        title: ['Retention and requests', 'डेटा रखने की अवधि और अनुरोध'],
        paragraphs: [
          [
            'The current implementation removes active account data through the deletion flow and uses a 90-day moderation review window. This is a technical default, not the final retention policy. Hosting providers, backup expiry, legal preservation and final grievance procedures must be settled before public launch. This preview does not promise immediate removal from every copy or backup.',
            'मौजूदा व्यवस्था में अकाउंट हटाने के फ्लो से सक्रिय अकाउंट डेटा हटता है और मॉडरेशन समीक्षा के लिए 90 दिन की अवधि है। यह तकनीकी व्यवस्था है, अंतिम रिटेंशन नीति नहीं। सार्वजनिक लॉन्च से पहले होस्टिंग सेवा, बैकअप की अवधि, कानूनी संरक्षण और अंतिम शिकायत प्रक्रिया तय होनी बाकी है। यह पूर्वावलोकन हर कॉपी या बैकअप से तुरंत हटने का वादा नहीं करता।',
          ],
          [
            'Contact Aaspaas Support for privacy, correction, deletion or moderation questions. We will need enough information to identify your account and understand the request; never email your password.',
            'गोपनीयता, सुधार, अकाउंट हटाने या मॉडरेशन के सवालों के लिए आसपास सपोर्ट से संपर्क करें। अकाउंट पहचानने और अनुरोध समझने लायक जानकारी की ज़रूरत होगी; पासवर्ड कभी ईमेल न करें।',
          ],
        ],
      },
    ],
  },
  terms: {
    title: ['Participation terms', 'इस्तेमाल की शर्तें'],
    sections: [
      {
        title: ['Adult pilot', 'वयस्कों के लिए पायलट'],
        paragraphs: [
          [
            'Aaspaas is currently an 18+ pilot for people across NCR and Western UP with shared interests. Use your own Google account and provide a truthful birthday and profile. Age is self-declared; Google sign-in does not verify your age or another member’s identity.',
            'आसपास अभी एनसीआर और पश्चिमी उत्तर प्रदेश में साझा रुचियों वाले लोगों के लिए 18+ पायलट है। अपना Google अकाउंट इस्तेमाल करें और सही जन्म तिथि व प्रोफ़ाइल भरें। उम्र स्वयं बताई जाती है; Google लॉगिन आपकी उम्र या दूसरे सदस्य की पहचान सत्यापित नहीं करता।',
          ],
        ],
      },
      {
        title: ['Respectful participation', 'सम्मान से जुड़ें'],
        paragraphs: [
          [
            'Only share content you are entitled to share. Do not impersonate, harass, threaten, scam, spam, expose private information or share unlawful content. Respect another person’s decision not to connect, chat or meet.',
            'सिर्फ़ वही कंटेंट साझा करें जिसे साझा करने का अधिकार आपके पास है। फ़र्ज़ी पहचान, परेशान करना, धमकी, धोखाधड़ी, स्पैम, निजी जानकारी उजागर करना या गैरकानूनी कंटेंट साझा करना मना है। कनेक्ट, चैट या मिलने से मना करने के दूसरे व्यक्ति के फैसले का सम्मान करें।',
          ],
          [
            'Meetings are voluntary. Aaspaas does not book, supervise or guarantee meetings, trainers, exam results or other members’ conduct. Do not share passwords, bank details or private addresses in conversations.',
            'मिलना स्वैच्छिक है। आसपास मीटिंग, ट्रेनर, परीक्षा के नतीजे या दूसरे सदस्यों के व्यवहार की बुकिंग, निगरानी या गारंटी नहीं देता। बातचीत में पासवर्ड, बैंक की जानकारी या निजी पता साझा न करें।',
          ],
        ],
      },
      {
        title: ['Moderation and leaving', 'मॉडरेशन और छोड़ने के विकल्प'],
        paragraphs: [
          [
            'Authorized moderators may hide reported messages, close groups or suspend accounts after review. Use support to ask about a decision. You can remove/block personal connections, leave joined groups or review account deletion in Settings. Created groups and their shared history are included in the deletion impact shown before confirmation.',
            'समीक्षा के बाद अधिकृत मॉडरेटर रिपोर्ट किए मैसेज छिपा सकते हैं, ग्रुप बंद कर सकते हैं या अकाउंट निलंबित कर सकते हैं। फैसले के बारे में पूछने के लिए सपोर्ट से संपर्क करें। निजी कनेक्शन हटाएँ/ब्लॉक करें, जुड़े ग्रुप छोड़ें या सेटिंग्स में अकाउंट हटाने का असर देखें। पुष्टि से पहले बताए गए असर में आपके बनाए ग्रुप और उनकी साझा बातचीत भी शामिल हैं।',
          ],
        ],
      },
    ],
  },
  'community-guidelines': {
    title: ['Community guidelines', 'समुदाय के नियम'],
    sections: [
      {
        title: ['Be kind. Respect a no.', 'सम्मान रखें। मना करने का हक़ मानें।'],
        paragraphs: [
          [
            'No harassment, bullying, stalking, threats, slurs or repeated unwanted messages. A shared group or an accepted request is not permission to pressure someone for photos, money, a relationship or a meeting.',
            'परेशान करना, धमकाना, पीछा करना, गाली देना या बार-बार अनचाहे मैसेज भेजना मना है। साझा ग्रुप या स्वीकार किए अनुरोध का मतलब फ़ोटो, पैसे, रिश्ते या मिलने के लिए दबाव डालने की अनुमति नहीं है।',
          ],
        ],
      },
      {
        title: ['Keep your purpose honest', 'अपना मकसद साफ़ रखें'],
        paragraphs: [
          [
            'Use an honest profile. Keep groups relevant to their shared purpose. No impersonation, scams, mass spam or attempts to evade a suspension.',
            'सही प्रोफ़ाइल रखें। ग्रुप की साझा रुचि का ध्यान रखें। फ़र्ज़ी पहचान, धोखाधड़ी, बड़े पैमाने पर स्पैम या निलंबन से बचने की कोशिश मना है।',
          ],
        ],
      },
      {
        title: ['Protect people and privacy', 'लोगों और उनकी निजी जानकारी का ध्यान रखें'],
        paragraphs: [
          [
            'Do not share someone’s address, phone number, documents, private conversations or intimate material without permission. Do not share exploitation, sexual content involving children or other unlawful content. Keep offline meetings voluntary and respect personal boundaries.',
            'किसी का पता, फ़ोन नंबर, दस्तावेज़, निजी बातचीत या अंतरंग सामग्री बिना अनुमति साझा न करें। शोषण, बच्चों से जुड़ी यौन सामग्री या अन्य गैरकानूनी कंटेंट साझा न करें। मिलना स्वैच्छिक रखें और निजी सीमाओं का सम्मान करें।',
          ],
        ],
      },
      {
        title: ['Report honestly', 'ईमानदारी से रिपोर्ट करें'],
        paragraphs: [
          [
            'Use Report person, Report group or the report action on a message. Explain what happened honestly; do not organize false reports. Blocking controls personal connections, not shared-group history. Ask Aaspaas Support about moderation decisions instead of evading restrictions.',
            'व्यक्ति, ग्रुप या मैसेज का रिपोर्ट विकल्प इस्तेमाल करें। समस्या ईमानदारी से बताएं; झूठी रिपोर्ट की योजना न बनाएं। ब्लॉक करने का असर निजी कनेक्शन पर होता है, साझा ग्रुप की बातचीत पर नहीं। पाबंदी से बचने के बजाय मॉडरेशन के फैसले के बारे में आसपास सपोर्ट से पूछें।',
          ],
        ],
      },
    ],
  },
};
