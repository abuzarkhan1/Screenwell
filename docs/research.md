# Research: Shots.so aur Screenwell ka market context

Name: **Screenwell**  
Version: 0.2  
Research checked: **10 December 2026**  
Product intent (revised 11 December 2026): **Local-first visual studio with optional cloud, collaboration and subscription features**

---

## 1. Research scope aur limits

> **Scope update:** The original desk research recommended a free local static editor. The user's 11 December 2026 direction now supersedes that product constraint and targets the full product categories in section 12. This update does not turn unverified Shots.so claims into facts, nor does it represent customer validation, a pricing decision, provider selection or legal approval.

Is document ka purpose Shots.so ko product reference ke taur par samajhna aur Screenwell ke initial direction ko inform karna hai. Ismein public product pages, policies aur competitor ke official pages review kiye gaye.

**Yeh desk research hai, customer validation nahi.** Interviews abhi nahi hue. Shots ke logged-in editor ke saare controls, export ke har format, internal renderer, server-side data flow aur internal architecture hands-on verify nahi kiye gaye.

The original research deliberately excluded payment/pricing comparison. Billing and subscriptions are now a Screenwell target, but provider choice, actual prices, tax/legal duties and product economics remain unresearched and must not be invented.

### Evidence labels

| Tag | Matlab |
|---|---|
| **[V-public]** | Reviewed public official page/policy par claim maujood hai; har claim ka hands-on output test nahi hua. |
| **[I]** | Product/market interpretation ya proposed direction; public fact nahi. |
| **[Not verified]** | Reviewed sources se claim establish nahi hua. Isay confirmed fact ki tarah use na karein. |

---

## 2. Executive summary

Shots.so ek browser-based screenshot/mockup presentation tool hai. Yeh images aur screen recordings ko device frames, layouts, matching backgrounds, visual effects aur motion ke saath polished marketing visuals mein present karne ke liye position hota hai. **[V-public]**

Iski value ek standalone phone frame mein nahi, balki upload → style/layout → preview → export workflow ko ek jagah dene mein hai. **[I]**

Screenwell ka full target local-first editor ko expanded devices/effects, reusable assets, batch workflows, real video/timeline, true 3D aur optional secure cloud/collaboration/billing tak le jana hai. Yeh exact clone nahi hoga; local editing account/network ke baghair usable rahegi.

---

## 3. Shots.so product profile

### 3.1 Kya hai

Shots.so apne aap ko social media, website aur doosre product visuals ke liye mockups, animations, videos aur images banane wale online tool ke taur par present karta hai. **[V-public]**

Public marketing flow:

> Screenshot/screen recording add karo → device/layout aur style choose karo → background/effects set karo → optional motion apply karo → export/share.

Yeh broad flow official homepage se supported hai; har editor control ka exact behaviour alag se test nahi hua. **[V-public]**

### 3.2 Publicly confirmed ya homepage par marketed capabilities

| Capability | Evidence aur limitation |
|---|---|
| Image aur video/screen-recording workflow | Homepage screenshots aur screen recordings ko style/animate karne ka zikr karti hai. **[V-public]** |
| Device families | iPhone, Android, iPad, Mac, browser aur watch-style mockups listed hain. Homepage par iPhone 18 Pro bhi current example ke taur par dikhaya gaya tha. Device catalog waqt ke saath badal sakta hai. **[V-public]** |
| Layouts | Pre-made layouts aur multiple device arrangements promote kiye gaye hain. Har layout ka exact count publicly establish nahi hua. **[V-public]** |
| Mockup styles | Public editor content mein Default, Glass Light/Dark, Liquid Glass, Inset, Outline aur Border options dikhte hain. Yeh public UI observation hai, complete catalog nahi. **[V-public]** |
| Backgrounds | “Magic backgrounds” media ke colors se match karne aur video ke liye live variants dene ka claim hai. Exact algorithm public nahi. **[V-public]** |
| Shapes, shadows, effects | 3D shapes, shadow overlays aur Noise/VHS/Glitch-type effects homepage par listed hain. **[V-public]** |
| Motion | Zoom, tilt/motion, parallax aur animation presets promote kiye gaye hain. Full keyframe timeline ya professional NLE workflow confirm nahi hua. **[V-public]** |
| Export | Social/App Store sizes, custom frame sizes aur up to 4K video ka homepage claim hai. Public editor embed mein PNG export option bhi dikh raha tha. Har codec/format/plan limit verify nahi ki gayi. **[V-public / Not verified]** |
| Share aur branding | Shareable links aur user ka apna logo/name watermark homepage par listed hain. Permissions aur account sharing model verify nahi hua. **[V-public / Not verified]** |
| Editor controls | Public editor content mein undo/redo, shortcuts, preview aur performance mode labels dikhte hain. **[V-public]** |

### 3.3 Important distinction: device frame aur true 3D

Homepage par “3D shapes” ka zikr **3D device model** hone ka proof nahi hai. Public sources device frames, styles, tilt/motion aur visual effects dikhate hain; Shots ke full 3D device model pipeline, GLB assets ya real-time camera controls public sources se confirm nahi hue. **[Not verified]**

Research mein is tarah distinguish karein:

- **Shots:** device mockups + layouts + motion/effects; true 3D device rendering unverified.
- **Rotato / Previewed:** official pages actual 3D device scenes/animations ko explicitly promote karti hain.

### 3.4 Magic background: fact vs implementation idea

Official copy ke mutabiq background content ke colors se match hota hai; method disclose nahi hai. Isliye “AI-generated background” ko confirmed fact na kahein. **[V-public]**

Dominant-color extraction, palette generation aur preset gradients Screenwell ka deterministic implementation idea hai—not a claim about Shots internals. **[I]**

---

## 4. Privacy, policy aur infrastructure

Shots ki public Privacy Policy aur Terms dono **23 April 2025** ki last-updated date dikhate hain. **[V-public]**

Policy mein account information, uploaded/created graphics, videos, text, usage/rendering data, browser/OS details aur cookies/analytics ka zikr hai. Vercel aur Cloudflare R2 service providers ke taur par listed hain. Policy account deletion ke baad personal data ke liye 90-day retention period bhi describe karti hai, kuch legal-retention exceptions ke saath. **[V-public]**

Terms ke mutabiq user apne User Content ke rights rakhta hai aur service operate/improve karne ke purpose ke liye Shots ko hosting, storage, display, reproduction aur distribution ka license deta hai. **[V-public]**

**Important limit:** policies cloud providers aur submitted content processing disclose karti hain, lekin reviewed public docs har operation ka rendering path—browser-side ya server-side—clear nahi karti. Isliye “har render cloud par hota hai” aur “poora editor local-only hai” dono ko verified fact na likhein. **[Not verified]**

Public pages mein Next.js/Webpack ya exact rendering engine ka definitive vendor statement nahi mila. Third-party technology scanner ko architecture proof na samjhein. **[Not verified]**

---

## 5. Audience aur customer pain hypotheses

Neeche ke segments plausible research hypotheses hain; customer interviews/usage data se validate nahi hue.

| Segment hypothesis | Possible job/pain |
|---|---|
| Indie hacker / SaaS founder | Launch/update visuals jaldi banana |
| Web developer | Website/product screen ko clean social/landing visual mein dikhana |
| Mobile app developer | Product UI ko device-style presentation mein use karna |
| Designer | Repeatable layouts aur mockups ka manual setup kam karna |
| Marketer/content creator | Ek visual ko multiple dimensions mein nikalna |
| Sensitive product UI wala developer | Unreleased screenshots apne machine par process karna chahna |

**Initial target hypothesis:** indie developers aur small SaaS founders. Is segment ko doosre users se zyada urgent need hai ya nahi—interviews se check karna hai. **[I]**

---

## 6. Competitor snapshot (features only; pricing excluded)

| Product | Publicly stated strength | Screenwell ke liye lesson |
|---|---|---|
| **Shots.so** | Device mockups, backgrounds, layouts, effects, animation/video presentation. | Convenience aur curated visual result par compete karta hai. |
| **Pika** | URL screenshot capture, browser/device styling, backgrounds, annotations/presets; official FAQ ke mutabiq main image editing browser mein hoti hai. Chrome extension image ko temporary AWS storage se editor tak bhejti hai. | URL capture alone unique differentiator nahi. Processing claims ko workflow-specific rakhein. |
| **Rotato** | Photorealistic 3D device mockups, animation aur local/offline workflow ki positioning. | True 3D quality aur privacy specialist territory hai; use a separate full-product renderer milestone with measurable parity tests. |
| **Previewed** | App Store/Google Play mockups, 3D snapshots, animations aur promo-video workflows. | Mobile-app/store-creative segment ek specialized product direction ho sakta hai. |
| **PreviewKit** | Website URL ya recording se device-scene video, background aur social-size outputs. | URL-to-video bhi already served use case hai; Screenwell ko batch/brand/local workflow se differentiate karna hoga. |

Sources aur pages review date ke saath section 10 mein hain. Competitor features marketing claims hain; paid/hands-on QA nahi kiya.

### 6.1 Competitive takeaways

1. **Generic device frame alone moat nahi hai.** **[I]**
2. **URL capture alone bhi moat nahi:** Pika aur PreviewKit apni public pages par URL capture promote karte hain. **[V-public]**
3. Possible combined differentiation: local-first privacy + multiple routes/viewports par batch creation + reusable brand/layout presets. Yeh hypothesis hai, validated demand nahi. **[I]**
4. True 3D/video ek high-complexity direction hai; static output ko pehle excellent banana zyada focused hai. **[I]**

---

## 7. Screenwell ki recommended direction

### Product promise

> Screenshot se polished, share-ready product visual banao—files aapke device par rahen.

### Full-product direction

- Local editing/import/export ko bina account ke complete aur reliable rakhein.
- Static composition mein original device frames, text/shapes, background, deterministic palette, effects aur reusable templates support karein.
- Supported media ke liye seek-safe timeline, animation aur verified video export build karein; proper 3D ko separate renderer ke saath add karein.
- Batch assets, local brand presets aur project bundle portability ko core workflow ka hissa banayein.
- Accounts, cloud sync, sharing, collaboration aur subscriptions optional network services hon; explicit opt-in, ownership, revocation, deletion aur local fallback ke bina enabled na hon.
- Browser-extension capture ek separate permission-scoped workflow hai; unrestricted server URL fetching ko SSRF/security review ke bina add na karein.

---

## 8. Pre-build validation

20 logon ko hypothetical product pitch dene ke bajaye unka **recent real workflow** samjhein. 10–15 target users se shuru karna practical hai; sample count apne aap validation nahi hota.

### Interview prompts

1. Aakhri baar product screenshot ko share/launch ke liye kaise tayyar kiya?
2. Kaunse exact steps aur tools use kiye? Output kahan publish hua?
3. Sabse zyada time ya rework kis step mein hua?
4. Kitne screenshots/sizes ek release mein chahiye the?
5. Kya workflow mein URL capture zaroori tha, ya screenshot pehle se available tha?
6. Kya screenshot cloud service mein upload karna blocker hai? Kis type ke data ke liye?
7. Kaunsa output unhone actually publish kiya—image, video, App Store asset, ya OG card?
8. Kya woh apne current process ke saath prototype test karenge aur next week dobara use karenge?

Avoid leading prompts jaise “Kya aap yeh tool use karoge?” Better evidence: user actual file dekhaye, prototype complete kare, aur repeat use kare.

### Local-mode validation signals

- First successful export tak ka time.
- Export attempt completion rate.
- Agle hafte wapas aakar doosra project/export banana.
- Templates/presets reuse.
- Interview feedback aur user-requested workflow.

Subscription/payment conversion abhi measure nahi hua; full-product billing economics aur provider research pending hain. Agar analytics add ho, to opt-in/transparent ho, content capture na kare, aur local-first promise ko break na kare.

---

## 9. Legal, licensing aur privacy risks

| Risk | Action |
|---|---|
| Apple device artwork | Apple ki App Store marketing guidelines Apple-provided product images ko “as is” use karne aur modification/3D simulation par restrictions batati hain. Generic device art use karein ya asset rights/use ko separately verify karein. Yeh legal advice nahi hai. |
| Other device designs/trademarks | Brand names, logos aur exact product artwork ko permission/licensing review ke bina bundle na karein. Generic SVG risk ko kam kar sakta hai, lekin universal legal clearance guarantee nahi karta. |
| Fonts | Bundled fonts ka license verify karein; font attribution/license notice preserve karein. |
| Stock/background assets | Har asset ki license aur allowed redistribution check karein. |
| User uploads | Local mode keeps user media/projects in the browser; optional cloud upload requires explicit consent and accurate retention/deletion notices. |
| App Store outputs | Generic marketing mockup ko “App Store submission compliant” na promise karein jab tak current Apple/Google asset rules aur dimensions validate na hon. |

---

## 10. Sources

Primary pages reviewed on **10 December 2026**; marketing copy product capability ka claim hai, independent output-quality test nahi.

- [Shots.so homepage](https://shots.so/) — product positioning, public feature claims aur embedded editor content. **[V-public]**
- [Shots.so Privacy Policy](https://shots.so/policy) — data categories, named service providers, retention. **[V-public]**
- [Shots.so Terms](https://shots.so/terms) — user-content ownership/license. **[V-public]**
- [Pika](https://pika.style/) and [Pika screenshot editor](https://pika.style/templates/screenshot-editor) — URL capture, browser editor, presets/privacy statements. **[V-public]**
- [Rotato](https://rotato.app/) and [Rotato Web privacy](https://app.rotato.app/help/importing/privacy) — 3D and local-workflow positioning. **[V-public]**
- [Previewed](https://previewed.app/pricing) — public product description includes 2D, 3D, animation and app-promo workflows. Pricing deliberately not reviewed here. **[V-public]**
- [PreviewKit](https://usepreviewkit.com/) — website URL/recording-to-mockup video workflow. **[V-public]**
- [Apple App Store Marketing Guidelines](https://developer.apple.com/app-store/marketing/guidelines/) — Apple product-image use requirements. **[V-public]**

---

## 11. Research conclusion — initial local-editor direction

- Aapka original core understanding sahi direction mein tha, lekin kuch editor-level details ko verified fact ke taur par nahi likhna chahiye.
- Magic Backgrounds ka method, Shots ka true 3D device renderer, text controls, shared workspace permissions, exact formats aur per-operation data path **public research se fully verify nahi hue**.
- The local-first static editor is the implemented foundation, not the final product limit.
- Developer-first automation may be useful, but URL capture alone is not a verified differentiator; user interviews remain pending.
- The full-product direction requires separate research for device asset licensing, video codecs, cloud providers, account/security requirements and subscription economics.

---

## 12. Full-product scope update and evidence status

A read-only fetch of the official homepage on 11 December 2026 showed public marketing claims for image/video mockups, animated zoom/motion, device families, pre-made layouts, magic backgrounds, shapes/shadows, filters/effects, social/App Store sizes, custom sizes, shareable links and video output up to 4K. These are **current public marketing claims**, not independent verification of every editor control or output quality.

The requested product target additionally includes actual account security, cloud sync, workspace permissions, collaboration and subscription entitlements. The homepage does not establish Shots.so's internal database, auth provider, billing APIs, renderer, video container pipeline or complete sharing authorization model. These remain implementation and research questions.

| Target area | Evidence currently available | Status for Screenwell |
|---|---|---|
| Static mockups/layouts/backgrounds | Public homepage claims; local editor has original generic phone/tablet/browser/laptop/desktop frames, 11 layouts, text/shapes, radial/linear backgrounds and palette; Chrome E2E tested. | Partial implementation; additional device variants, textures/effects, visual parity baselines and library review pending. |
| Video, motion, 3D | Homepage markets motion/video and device families; exact internals not public. | Not implemented; requires actual decoder/muxer, timeline and 3D rendering proof. |
| Device assets/effects | Public feature categories only; no Shots asset rights or full catalog verified. Screenwell now has five original generic 2D frame families; no true 3D or effects renderer yet. | Expand original/properly licensed work; legal and visual review pending. |
| Projects/sharing/collaboration | Marketing pages mention sharable links; exact permissions are not verified. | Local projects exist; cloud/team features not implemented. |
| Accounts and billing | Not established by this homepage fetch. | Product target requested; provider and credential setup are open dependencies. |

Customer interviews, competitor hands-on tests, subscription price research, asset legal review and production provider validation have not happened. Do not present these gaps as facts or invent results.
