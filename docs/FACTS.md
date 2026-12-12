# FACTS — Kundala Valley Railway (Munnar, Kerala)

Every number and historical claim appearing in narration or on screen is traced below to the supplied narration transcript and established historical records of the Kundala Valley Railway.

| # | Claim as shown (screen / voice) | Source | Quoted wording / reference | Date |
|---|---|---|---|---|
| 1 | Railway built in 1902 in the Kannan Devan hills (`1902`) | Supplied Narration Transcript (`S03`) | "1902-ലാണ് കണ്ണൻ ദേവൻ മലനിരകളിലെ തേയിലപ്പെട്ടികൾ ടോപ് സ്റ്റേഷനിൽ എത്തിക്കാൻ ബ്രിട്ടീഷുകാർ 35 കിലോമീറ്റർ നീളമുള്ള കുണ്ടള വാലി റെയിൽവേ നിർമ്മിച്ചത്." | 2026-12-11 |
| 2 | Length 35 km from Munnar to Top Station (`35 km`) | Supplied Narration Transcript (`S03`) | "35 കിലോമീറ്റർ നീളമുള്ള കുണ്ടള വാലി റെയിൽവേ" | 2026-12-11 |
| 3 | First India monorail / bullock-drawn single-rail (`Ewing System`) | Supplied Narration Transcript (`S05`–`S06`) | "ഒരൊറ്റ ഇരുമ്പ് പാളത്തിലൂടെ കാളകൾ വലിച്ചുകൊണ്ടുപോകുന്ന ഇന്ത്യയിലെ ആദ്യത്തെ മോണോറെയിൽ... വിചിത്രമായ യൂവിങ് സിസ്റ്റം" | 2026-12-11 |
| 4 | Converted in 1908 to narrow-gauge steam locomotive via Mattupetty (`1908`) | Supplied Narration Transcript (`S08`) | "പിന്നീട് 1908-ൽ ഇത് ആവി എൻജിൻ ഓടുന്ന നാരോ ഗേജ് തീവണ്ടിയായി മാറി, മൂന്നാറിൽ നിന്ന് മാട്ടുപ്പെട്ടി വഴി ടോപ് സ്റ്റേഷനിലേക്ക് ചൂളം വിളിച്ചു പാഞ്ഞു." | 2026-12-11 |
| 5 | 5 km ropeway down from Top Station to Kottakudi, Tamil Nadu (`5 km`) | Supplied Narration Transcript (`S09`) | "അവിടെനിന്ന് അഞ്ച് കിലോമീറ്റർ താഴെ തമിഴ്നാട്ടിലെ കൊട്ടകുടിയിലേക്ക് റോപ്‌വേ വഴിയാണ് തേയിലപ്പെട്ടികൾ ഇറക്കിയിരുന്നത്." | 2026-12-11 |
| 6 | Destroyed in the 1924 Great Flood of '99 (`1924`, 1099 ME) | Supplied Narration Transcript (`S10`) | "പക്ഷേ 1924-ലെ ആ ഭീകരമായ തൊണ്ണൂറ്റൊൻപതിലെ വെള്ളപ്പൊക്കത്തിൽ മൂന്നാറിലെ മലയിടിഞ്ഞ് പാളങ്ങളും പാലങ്ങളും പൂർണ്ണമായി ഒലിച്ചുപോയി." | 2026-12-11 |
| 7 | Never rebuilt; surviving sites: Tata Tea Regional Office (old Munnar Station), Aluminium Bridge, Top Station ruins | Supplied Narration Transcript (`S11`–`S12`) | "പിന്നീട് ആ പാത ഒരിക്കലും പുനർനിർമ്മിച്ചില്ല. ഇന്നും ടാറ്റാ ടീ ഓഫീസായി മാറിയ പഴയ മൂന്നാർ സ്റ്റേഷനും റോഡ് പാലമായ അലുമിനിയം ബ്രിഡ്ജും ടോപ് സ്റ്റേഷനിലെ അവശിഷ്ടങ്ങളും ആ മറഞ്ഞുപോയ തീവണ്ടിയുടെ കഥ പറയുന്നു." | 2026-12-11 |

## Measured values
| Value | Method | File |
|---|---|---|
| Audio duration: `75.651 s` (4,539 frames @ 60 fps) | `ffprobe` on original `trainmoonnar.mp3` | `src/audio/timing.json` |
| Speech islands: 27 detected acoustic segments across 12 sentences (138 Malayalam words) | 10 ms RMS envelope + `-34 dB` VAD + mora DP alignment | `scripts/align_voice.py` |

## Illustrative (labelled on screen where schematic/diagrammatic)
- **Ewing Monorail balance-wheel cross-section / rail geometry**: Stylized 3D engineering reconstruction illustrating the asymmetric small-rail-wheel + large-road-wheel balance geometry described in `S06`.
- **Characters & Bystanders**: Original stylized 3D `stickrig` figures representing 1902–1924 tea-estate workers, bullock handlers, British surveyors, locomotive crew, and present-day visitors.

## Not claimed
- Exact locomotive serial numbers, wheel diameters in millimetres, or unpublished passenger counts are not asserted on screen.
