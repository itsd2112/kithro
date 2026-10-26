# Aaspaas privacy notice — working draft

**Not published or effective.** Final grievance procedures and legal retention review remain pending. This draft records the current implementation and flags proposed pilot policy separately.

Operator: **Deepak Kumar (individual operator of Aaspaas)**

Website: **[CONFIRM DOMAIN]**  
Privacy/support contact: **Aaspaas Support — aaspaas.hello@gmail.com**

Grievance contact/process: **[CONFIRM]**  
Effective date/version: **[SET WHEN FINALIZED]**

## 1. What Aaspaas does

Aaspaas helps people find nearby people and communities through shared interests. The proposed first pilot is for adults aged eighteen or older. The adult-only pilot is a product decision; the local app requires a private, self-declared adult birthday for authenticated participation. Younger-user participation is not part of the proposed pilot.

## 2. Information used by the app

| Information                                                                                      | Current purpose                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Google account identifier, verified email and display name                                       | Create and recognize the Aaspaas account and sign in. The app requests OpenID, email and profile scopes; it does not store Google access, refresh or ID tokens.                                                                           |
| Profile name, town/village, district, interests and specific interests                           | Build the profile, find shared interests and filter local communities/connections. Location is user-entered; the app does not request GPS or a home address.                                                                              |
| Required private birthday; optional gender, discovery choice, connection purpose and preferences | Calculate self-declared age for pilot participation, discovery/chat eligibility and optional connection preferences. Birthday remains private. This does not verify age or identity; the appropriate assurance method still needs review. |
| Group metadata, memberships, connection requests and relationships                               | Support creating/joining/leaving groups and mutual connections.                                                                                                                                                                           |
| Direct/group messages, timestamps, sequence and retry identifiers                                | Store, deliver and order text conversations and prevent duplicate sends.                                                                                                                                                                  |
| Reported content snapshots, reasons, optional notes, review notes and actions                    | Allow moderators to investigate reports and take/reverse actions.                                                                                                                                                                         |
| Session and browser-bound login information                                                      | Maintain secure login, expire/revoke sessions and prevent request/login forgery. Session bearer tokens are hashed in the database.                                                                                                        |
| Request/network information used for service operation                                           | Operate security and rate limits; production proxy/logging providers and retention must be confirmed before launch.                                                                                                                       |

Avoid putting passwords, identification documents, bank details, private addresses or other sensitive information into profile text, group descriptions, messages or reports.

## 3. Who can see information

- A profile does not enter personal discovery by default. Current adult opt-in discovery shows name, calculated age, optional gender, area, interests and connection purpose to eligible signed-in adults. Full birthday, email and connection preferences are not public profile fields.
- Accepted eligible private connections can read their shared conversation. This is access-controlled chat, not end-to-end encryption.
- Group metadata is publicly browsable. Current members can read group history, including messages from before they joined. Personal connection blocks do not hide shared-group messages.
- Authorized moderators can see reported content and notes in the review queue. A report is not displayed to the reported person. This is confidential reporting to the service, not anonymous reporting to its operator.
- Production service providers, legally required disclosures and safeguards must be documented once providers, contracts and the legal process are confirmed. No unverified claim about a hosting country or processor is made in this draft.

Names, custom locations, profile/group text and messages remain as written when the interface language changes. They are not sent to a translation service by the implemented language feature.

## 4. Cookies and device preferences

The app uses HttpOnly session and short-lived login cookies. English/Hindi and theme preferences are stored on the device. The current app does not implement advertising trackers or a third-party analytics SDK. Recheck this statement if deployment adds analytics, monitoring or other integrations.

## 5. Controls and deletion

Current Settings/profile controls allow users to change profile information, disable personal discovery, block/remove personal connections, leave joined groups, report content and request deletion through a typed confirmation.

Current local account deletion removes active profile/account records, sessions and personal relationships/conversations, removes authored messages from joined groups and deletes groups created by that account together with their shared history. That impact is shown before confirmation. Rejoining with Google creates a new profile rather than restoring deleted communities.

**Retention review required before launch:** the implementation currently retains moderation cases for a 90-day review window, excludes expired cases from review and schedules bounded physical cleanup. Those defaults are not a final legal retention policy. Applicable registration/security-record preservation, lawful holds, backup expiry and post-deletion retention must be mapped and implemented before this section becomes a public promise. Do not claim that all records always disappear immediately or that 90 days is a universal legal maximum.

## 6. Requests and complaints

Contact **aaspaas.hello@gmail.com** for questions and any applicable access, correction, erasure, withdrawal or grievance requests. Add the actual verification and response process, applicable timelines and escalation routes after the operator and legal review are confirmed. Do not invent a response-time guarantee that the operator cannot meet.

## 7. Children and future participation

The proposed pilot is adult-only. It does not claim to verify identity or to have a parental-consent system. Any later younger-user release will require its own eligibility, consent, privacy and safety design before participation is enabled.

## 8. Changes

Publish a dated version and explain material changes to users. Determine when renewed notice or acceptance is appropriate before implementing a material change.

## Plain Hindi drafting summary

आसपास का पहला प्रस्तावित पायलट 18+ लोगों के लिए होगा। प्रोफ़ाइल, रुचियाँ और ग्रुप की जानकारी ऐप चलाने के लिए इस्तेमाल होती हैं। पूरा जन्मदिन, ईमेल और कनेक्शन की पसंद सार्वजनिक प्रोफ़ाइल में नहीं दिखते। ग्रुप के सदस्य पुराने मैसेज भी पढ़ सकते हैं। रिपोर्ट किया गया कंटेंट मॉडरेटर देख सकते हैं। अकाउंट हटाने का असर पुष्टि करने से पहले दिखाया जाता है। व्यक्तिगत ऑपरेटर Deepak Kumar हैं और मदद/गोपनीयता का संपर्क aaspaas.hello@gmail.com है। अंतिम डेटा-रिटेंशन और शिकायत प्रक्रिया अभी तय होनी बाकी है।

This summary is a draft aid. The final Hindi notice must communicate the same confirmed terms and choices as the final English notice.
