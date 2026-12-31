# โครงสร้างบน Cloudflare

## ตอนนี้มีอะไรอยู่บ้าง

| อะไร | ที่อยู่ | Worker | โค้ด |
|---|---|---|---|
| ตัวเว็บ | https://48thdb.com | `48thdb-site` (ไฟล์สแตติก) | `site.wrangler.toml` ที่รากโปรเจกต์ |
| ส่งต่อ www | https://www.48thdb.com → 48thdb.com | `48thdb-www` | `worker/www/` |
| ตัวเช็กไลฟ์ YouTube | https://api.48thdb.com | `48thdb-live` | `worker/live-worker.js` |

ส่วนข้อมูลสมาชิกกับระบบล็อกอินยังอยู่ที่ Firebase เหมือนเดิม

เว็บเดิมที่ framenaldo.github.io ยังเปิดอยู่ แต่ `index.html` จะพาคนที่เข้าทางนั้นมาที่ 48thdb.com ให้เอง

**deploy อัตโนมัติ** ทุกครั้งที่ push จะมี workflow "Deploy site" อัปเว็บขึ้น Cloudflare ให้ ต้องมี secret ชื่อ `CLOUDFLARE_API_TOKEN` ใน GitHub (ดูวิธีสร้างท้ายไฟล์นี้) ส่วน Worker สองตัวในโฟลเดอร์นี้ไม่ได้ deploy อัตโนมัติ แก้แล้วต้องรัน `wrangler deploy` เอง

## ตัวเช็กไลฟ์ YouTube ทำอะไร

เว็บถาม YouTube ตรง ๆ จากเบราว์เซอร์ไม่ได้ (ไม่มี CORS) Worker ตัวนี้จึงไปดูหน้า `/live` ของช่อง BNK48 และ CGM48 แล้วตอบกลับว่าช่องไหนกำลังถ่ายทอดสดอยู่ ช่องที่ไม่มีไลฟ์ไม่ใช้คีย์ API จึงไม่กินโควตา

รหัสคลิปอ่านจากที่หน้าเพจบอกเองว่าเป็นหน้าของคลิปไหน (`PAGE_VIDEO`) ไม่ใช่ `videoId` ตัวแรกที่เจอ ซึ่งอาจเป็นคลิปข้าง ๆ แล้วถาม YouTube Data API ซ้ำ (แคชเดียวกับ `/stream`) ว่าเริ่มแล้วจริง ไม่ใช่แค่ห้องรอ และเอาชื่อคลิปมาด้วย
`?force=yt&debug=1` บอกว่าเห็นอะไรจากแต่ละช่อง ช่องของ BNK48 คือ `@BNK48OfficialYoutube` (`@bnk48official` เป็นช่องว่าง)

หน้าเว็บถามทุกหนึ่งนาที ใช้คำตอบนี้ทำป้าย "กำลังไลฟ์อยู่" ในงานที่มีถ่ายทอดสด ถ้า Worker ล่ม เว็บจะถอยไปใช้ไฟล์ `data/live-now.json` ที่ GitHub Actions เขียนไว้แทนเอง

### ไลฟ์ของงานจบเมื่อไหร่ (`/stream`)

งานที่ลิงก์ถ่ายทอดสดเป็นคลิปเดียว (youtu.be/…, watch?v=…, /live/…) เว็บถาม
`https://api.48thdb.com/stream?v=<id>,<id>` ทุกหนึ่งนาที เฉพาะงานของวันนี้ (ไม่เกิน 6 คลิป)
Worker ถาม YouTube Data API (`videos.list` ส่วน `liveStreamingDetails`, 1 หน่วยโควตาต่อครั้ง ใช้ secret `YOUTUBE_API_KEY`)
แล้วตอบ `live`, `start`, `end` กับชื่อคลิปและชื่อช่อง (`title`, `channel`) ของแต่ละคลิป เว็บใช้ค่านี้ปิดงานเป็น "จบแล้ว" ทันทีที่ไลฟ์จบ
และให้งานยังเปิดอยู่ถ้าไลฟ์เลยเวลา คลิปที่จบแล้วเก็บแคชไว้ 1 วัน ที่ยังไม่จบเก็บ 1 นาที (อีกเกิน 1 ชั่วโมงจะเริ่ม เก็บ 10 นาที)
(หน้า watch ของ YouTube บอกข้อมูลเดียวกันได้ฟรี แต่ YouTube ตอบ Cloudflare ด้วย 429)

### ยอดโหวต GE บนบล็อกเชน (`/chain`)

ตั้งแต่ 13 ต.ค. 2026 หน้า scan.tokenx.finance ตอบคนที่เข้าจากในไทยด้วย 410 (ทุกหน้า) แต่จากต่างประเทศยังตอบปกติ
หน้าโหวตสดจึงถาม `POST https://api.48thdb.com/chain` แทน Worker ไปถาม TokenX ให้ (จาก Cloudflare ยังผ่าน)
รับแค่ `eth_blockNumber` กับ `eth_getLogs` ของสัญญาโหวต GE2026, GE2025 และโทเคน GE6 เท่านั้น
เลขบล็อกล่าสุดเก็บแคช 2 วินาที ช่วงบล็อกที่ผ่านมาแล้วเกิน 10 นาทีเก็บ 1 วัน ถ้า Worker ใช้ไม่ได้ หน้าเว็บจะลองถาม TokenX ตรงเอง

### ทำไมไม่เช็กไลฟ์ในแอป iAM48

เคยทำแล้ว แต่ใช้ไม่ได้จริง: ข้อมูลที่ `app.bnk48.com` เปิดให้ดึงคือรายการ **Catch-up** (ดูย้อนหลัง) ไลฟ์จะโผล่ในรายการนั้นก็ต่อเมื่อจบแล้ว ส่วนไลฟ์ที่กำลังเกิดขึ้นอยู่ในแอปมือถือ ใช้ API ที่ไม่เปิดสาธารณะ

ตรวจกับไลฟ์จริงเมื่อ 21 ก.ย. 2026: Shenae กำลังไลฟ์อยู่ในแอป แต่รายการของเธอบนเว็บล่าสุดยังเป็นวันที่ 17 ก.ย. และหน้าโปรไฟล์ของเธอก็ไม่มีสัญญาณอะไรบอกว่ากำลังไลฟ์

ข้อมูล Catch-up ยังใช้อยู่ตามเดิม คือสถิติไลฟ์ของแต่ละคนที่อัปเดตทุกเที่ยงคืน

### ไลฟ์ที่เพิ่งจบ (ทุก 15 นาที)

รอบเที่ยงคืนดึงประวัติไลฟ์ทั้งหมดลง `data/lives.json` ส่วนระหว่างวัน Worker ตัวนี้มี cron ทุก 5 นาที
แต่ละรอบดูรายการ Catch-up ของสมาชิกหนึ่งในสาม (ให้ต่ำกว่าเพดาน 50 คำขอต่อรอบของแพ็กเกจฟรี)
ทุกคนจึงถูกดูทุก 15 นาที ไลฟ์ 3 วันล่าสุดของแต่ละคนเก็บไว้ใน KV ชื่อ `IAM`
แล้วตอบที่ https://api.48thdb.com/iam หน้าเว็บเอาไลฟ์ที่ใหม่กว่าไฟล์ไปบวกเพิ่มเอง

- รายชื่อสมาชิกกับเลข iAM ของแต่ละคนอ่านจาก `data/lives.json` บนเว็บ (วันละ 2 ครั้ง) จึงตรงกันเสมอ สมาชิกที่จบการศึกษาแล้ว (มี `grad` ในไฟล์) ไม่ถูกเช็ก เพราะไม่ได้ไลฟ์แล้ว
- ตัวเลขที่ต้องดูเป็นคู่หรือเป็นวัน (ไลฟ์วันเดียวกัน, ไลฟ์พร้อมกัน, ติดกันหลายวัน ฯลฯ) ยังรอรอบเที่ยงคืน
- `checked` คือเวลาที่ดูครบทุกคนแล้ว ถ้าเป็น `null` แปลว่ายังดูไม่ครบสามกลุ่ม (เช่นเพิ่ง deploy)

### โพสต์ของสมาชิกใน iAM48 (`/timeline` ทุกนาที)

- **ทางเดินติดอีกครั้งที่ 851310 นาน 18 ชม. (13 พ.ย. 2026)**: โพสต์ถัดไป (851505, 851506, 851519) อยู่ห่าง 195–209 เลข เกินที่การกวาด `blind` เอื้อมถึง (150) และตกระหว่างการมองไกลที่ +200 กับ +260 แก้โดยให้ยิ่งเงียบนานยิ่งกวาดไกล (`TL_WIDE`, `tlReach`): เงียบเกิน 30 นาทีกวาดถึง +400, เกิน 3 ชม. ถึง +900, เกิน 12 ชม. ถึง +1,800 (กวาดช้าลงเป็นรอบละ 12 / 20 / 30 นาทีต่อหนึ่งช่วงเลข เพื่อไม่รบกวนแอป) และถามทีละ 16 เลข (`TL_BATCH`) เพราะแอปตอบ 500/502 เมื่อถูกถามพร้อมกันเป็นร้อย เจอโพสต์ไกลแล้วก็เดินตามทันภายในไม่กี่นาที ทดลองกับแอปจริงแล้ว (ไล่จาก 851310 จนถึง 851594 ใน 8 นาที) `st.movedAt` จำว่าเห็นอะไรใหม่ครั้งสุดท้ายเมื่อไร

**อัปเกรดเป็น Workers Paid แล้ว (10 พ.ย. 2026)**: ทางเดินรันทุกนาที (cron `* * * * *`) ไม่ใช่ทุก 5 นาที ตามหลังไกลก็ไล่รอบละ 48 เลข ถ้าไม่ได้รันเกิน 5 นาที คนเปิดเว็บจะสั่งรันแทน การกวาดตอน `blind` ขยับทุกรอบ จึงครบ +150 ภายใน 6 นาที รายการ Catch-up ดูครบทุกคนทุก 5 นาที (`IAM_SLICES = 1`) การแจ้งเตือนส่งได้รอบละ 400 (`MAX_SENDS`) หน้าเว็บดึงโพสต์ใหม่ทุก 2 นาที ข้อความข้างล่างที่พูดถึง 5 นาทีและเพดาน 50 คำขอเป็นของแพ็กเกจฟรี

ทุกโพสต์ในแอปมีหน้าสาธารณะ `app.bnk48.com/timeline/content-member-timeline/<เลข>` แต่ไม่มีรายการโพสต์
และเลขพวกนี้นับรวมกับไลฟ์และของอย่างอื่นในแอป (โพสต์ของสมาชิกมีราวหนึ่งในยี่สิบเลข เลขที่ไม่ใช่โพสต์ตอบ 404)
Worker จึงมี cron แยกอีกตัว (`2-59/5 * * * *` นาทีที่ 2, 7, 12 …) ไล่ถาม 16 เลขถัดจากเลขสูงสุดที่รู้แล้ว
พร้อมกันทีเดียว และถามไกลออกไปอีก 4 เลข (+30 +60 +100 +200) เพื่อรู้ว่าเลขเดินไปถึงไหน รวม 20 คำขอต่อรอบ
เลขสูงสุดที่เคยเจอว่ามีอยู่จริงจำไว้ข้ามรอบ (`top` ใน `tl-v1`) ทางเดินจึงข้ามช่วงเลขว่างยาว ๆ ได้
(18 ต.ค. 2026 ทางเดินเคยติดอยู่หน้าช่วงเลขว่างราว 80 เลขสองชั่วโมง เพราะลืมว่าเคยเจอโพสต์อยู่ถัดไป)
เลขที่ตอบ 404 แต่ต่ำกว่าเลขที่รู้ว่ามีอยู่ถือว่าไม่ใช่โพสต์และข้ามไปเลย ส่วนที่สูงกว่าอาจยังไม่เกิด จะถามใหม่รอบหน้า
ไลฟ์ล่าสุดจากรายการ Catch-up ก็นับเป็นเลขที่รู้ว่ามี ทางเดินจึงไม่ติดตอนมีไลฟ์ต่อกันยาว ๆ

- **ทางเดินติดอยู่หน้าช่วงเลขว่างยาว ๆ (7 พ.ย. 2026)**: เลขของโพสต์อาจห่างกันเป็นร้อย (หนึ่งในร้อยเลขที่เป็นโพสต์สมาชิก) ทางเดินจึงเคยรออยู่ที่ 849322 สิบสองชั่วโมง ทั้งที่โพสต์ 849375 และ 849460 มีอยู่แล้ว เพราะ 16 เลขถัดไปว่างและเลขไกล +30 +60 +100 +200 บังเอิญไม่ตรงโพสต์ ตอนนี้ถ้าไม่มีเลขไหนที่รู้ว่ามีอยู่เหนือทางเดิน (`blind`) แต่ละรอบถาม 12 เลขติดกัน กับเลขห่างกันทีละ 6 ออกไปถึง +150 โดยจุดเริ่มเลื่อนทีละรอบ (`TL_SWEEP`, `TL_REACH`) ภายใน 6 รอบ (30 นาที) จึงถามครบทุกเลข เจอโพสต์เมื่อไรก็รู้ว่าเลขเดินไปถึงไหน และกลับไปไล่ทีละ 16 ตามเดิม ต้องไม่ใช่ลิมิตของ Cloudflare: รอบละไม่เกิน ~45 คำขอรวม KV (ลิมิตแพ็กเกจฟรี 50) cron อื่นยังทำงานปกติ
- `checked` ในคำตอบของ `/timeline` มาจากแคชของศูนย์ข้อมูลที่ตอบ ถ้าแคชหมด (60 วินาที) จะอ่าน `at` จาก KV ซึ่งเขียนเฉพาะตอนมีอะไรขยับ (ตอนนี้บังคับเขียนทุก 30 นาทีด้วย) จึงอาจดูเก่ากว่าความจริงได้
- เก็บต่อโพสต์: ใคร, เวลาโดยประมาณ (หน้าบอกแค่ "40 mins ago"), ข้อความ 200 ตัวอักษรแรก, ลิงก์รูปไม่เกิน 3 รูป, เป็นคลิปไหม
- โพสต์ที่ล็อกไว้ในแอป ("Exclusive on iAM48") เก็บแค่ว่าใครโพสต์ ไม่ดึงเนื้อหา
- รูปของแฟนที่ส่งกิฟต์ในหน้าโพสต์ไม่เก็บ
- **Special Thanks** (จดหมายขอบคุณแฟน ๆ, 14 ธ.ค. 2026) ใช้เลขชุดเดียวกันแต่อยู่อีกที่อยู่ `content-member-batch-thankyou/<เลข>` เลขที่ทางเดินผ่านแล้วไม่ใช่โพสต์ธรรมดาจึงถามที่อยู่นี้ด้วย เก็บพร้อม `ty:1`
- เก็บ 7 วัน ไม่เกิน 120 โพสต์ ใน KV คีย์ `tl-v1` เขียนเฉพาะตอนมีโพสต์ใหม่หรือทางเดินขยับ (ไม่เกิน 288 ครั้งต่อวัน)

```bash
curl 'https://api.48thdb.com/timeline'
```

### แคมเปญวันเกิดใน iAM48 (`/campaigns`, campaign.js)

- Durable Object `Campaigns` ตัวเดียวอ่านหน้า `app.bnk48.com/campaign/<n>` ให้ทุกคน เก็บเฉพาะแคมเปญที่ยังเปิด
- มีคนเปิดหน้าที่โชว์แคมเปญอยู่ (WebSocket): ดูทุก 20 วินาที และทุก 10 วินาทีใน 10 นาทีหลังยอดขยับ ไม่มีใครดู: ทุก 5 นาทีตาม cron
- หาแคมเปญใหม่ทุก 10 นาที จากเลขถัดไป 12 เลข (และ 5 เลขก่อนหน้าที่เคยเป็น 404)
- ขั้นและป้ายบิลบอร์ดอ่านจากหน้าของแต่ละคน หน้าไหนอ่านไม่ออกเกิน 6 ชั่วโมงจะไม่แสดง แต่ยังถามต่อไปจนกว่าจะปิดแคมเปญ แล้วกลับมาเองเมื่ออ่านได้
- หน้าที่ไม่มีคำว่า Funded (เช่น หน้าปิดปรับปรุงของแอป ซึ่งตอบทุกเลข) ไม่นับเป็นแคมเปญ `top` ในคำตอบคือเลขล่าสุดที่อ่านเจอ ถ้ากระโดดไกลจากแคมเปญจริงแปลว่าเดินเลยไปแล้ว
- ดูคำตอบ: `curl -s https://api.48thdb.com/campaigns`

### ถามเว็บได้ (`/ask`) — ใช้ Workers AI

พิมพ์คำถามในช่องค้นหา หน้าเว็บส่งคำถาม (POST ข้อความล้วน ไม่เกิน 140 ตัวอักษร) มาที่ `/ask`
AI แค่อ่านคำถามออกมาเป็นเงื่อนไข (ถามเรื่องอะไร ใคร ช่วงไหน) แล้วหน้าเว็บหาคำตอบจากข้อมูลของตัวเอง คำตอบจึงไม่มีอะไรที่ AI แต่ง
คำถามเดิมจำไว้ 7 วัน คนเดียวถามได้ไม่เกิน 40 ครั้งใน 10 นาที และเครื่องหนึ่งไม่เกิน 50 ครั้งต่อวัน ราว 25 neurons ต่อคำถาม

Workers AI ฟรีวันละ 10,000 neurons (ราว 400 คำถาม) ถ้าเกินในแผนฟรี AI จะตอบ error หน้าเว็บก็แค่กลับไปค้นหาแบบเดิม
หน้าเว็บเปิดช่องถามเมื่อ `GET /ask` ตอบ 405 (แปลว่า Worker ที่มี `/ask` deploy แล้ว)

```bash
curl -X POST --data 'ใครเกิดเดือนพฤศจิกายน' 'https://api.48thdb.com/ask'
```

### จำนวนผู้เข้าชม (เห็นเฉพาะเจ้าของเว็บ)

`https://api.48thdb.com/visits` อ่านตัวเลขจาก Cloudflare Web Analytics ให้การ์ด "ผู้เข้าชมเว็บ" ในหน้าโปรไฟล์
ตอบเฉพาะเมื่อส่ง Firebase ID token ของเจ้าของเว็บมา: Worker ตรวจลายเซ็นของ Google บนโทเค็น
และดูว่าเป็นอีเมลเจ้าของเว็บที่ยืนยันแล้ว (secret `OWNER_EMAIL` — ไม่เก็บอีเมลไว้ใน repo) คนอื่นได้ 403
(เคยให้ถาม Firestore REST แทน แต่ตอบ 429 Quota exceeded)

ต้องมี secret `CF_ANALYTICS_TOKEN` (สิทธิ์ Account · Account Analytics · Read) และ `OWNER_EMAIL` ตั้งครั้งเดียว:

```bash
cd worker
npm_config_cache="$HOME/.npm-wrangler" npx wrangler secret put CF_ANALYTICS_TOKEN
```

ตัวเลขเก็บแคชไว้ 2 นาที

#### หน้าไหนถูกเปิด

Web Analytics เห็นทุกหน้าเป็น `/` เพราะตัด `?v=...` ทิ้ง หน้าเว็บจึงบอกเองทุกครั้งที่เปลี่ยนหน้า
ด้วย `GET https://api.48thdb.com/hit?p=<ชื่อหน้า>&i=<id สมาชิกหรืองาน>` (ไม่ส่งอะไรที่บอกว่าเป็นใคร
ไม่นับการเข้าของเจ้าของเว็บ และไม่นับเมื่อเปิดจากที่อื่นที่ไม่ใช่ 48thdb.com)
Worker เก็บลง Workers Analytics Engine (binding `HITS`, dataset `hits_48thdb` ใน `wrangler.toml` สร้างเองตอนเขียนครั้งแรก)
แล้ว `/visits` อ่านกลับด้วย SQL API ใช้โทเค็น `CF_ANALYTICS_TOKEN` ตัวเดิม
แผนฟรีเขียนได้วันละ 100,000 ครั้ง

#### สถิติที่เก็บไว้ถาวร

Cloudflare เก็บหน้าที่เปิดไว้ 3 เดือน และยอดเข้าเว็บ 6 เดือน `stats.js` จึงจดแต่ละวันลง Durable Object `Online` หลังเที่ยงคืน 20 นาที
(ทำเองทุก 5 นาทีจนครบ รวมวันเก่าที่ยังเหลือ) อ่านได้ที่ `GET /stats` เฉพาะเจ้าของเว็บ ส่วน `GET /stats/ok` บอกแค่ว่ายังเก็บอยู่ไหม ไม่มีตัวเลขคนเข้า
สิ่งที่คนทำ (แกะซอง แลกการ์ด กดหัวใจ …) นับเป็นคำเดียวลง dataset `did_48thdb` ไม่มีว่าใครทำ

#### จาก Google Search

`/visits` ยังอ่านตัวเลขจาก Google Search Console (property `sc-domain:48thdb.com`) ด้วยสิทธิ์อ่านอย่างเดียว
ที่เจ้าของเว็บอนุญาตเองครั้งเดียว: สร้าง OAuth client แบบ Desktop app (Google Auth Platform, Publish app แล้ว
ไม่งั้นสิทธิ์หมดใน 7 วัน) แล้วรัน

```bash
node scripts/gsc-auth.mjs ~/Downloads/<client_secret>.json
```

สคริปต์เปิดหน้าล็อกอิน Google เช็กว่าบัญชีนั้นเห็น 48thdb.com แล้วเก็บ client id/secret กับ refresh token
เข้า secret `GSC_OAUTH` เองโดยไม่แสดงออกมา (คีย์ของ service account ใช้ไม่ได้ เพราะนโยบายองค์กรของ
Google Cloud ปิดการสร้างคีย์ไว้ — `GSC_KEY` ยังรองรับไว้เผื่อ)

ตัวเลขของ Google ช้ากว่าจริง 2–3 วัน จึงเก็บแคชไว้ 30 นาที ไม่มี secret นี้ การ์ดจะขึ้นขั้นตอนตั้งค่าแทน

### แปลประวัติย่อ (`/translate` เฉพาะเจ้าของเว็บ)

ตอนเจ้าของเว็บบันทึกหรืออนุมัติประวัติย่อของเมมเบอร์ หน้าเว็บส่งข้อความมาที่ `POST /translate`
พร้อม ID token ของ Firebase (ตรวจแบบเดียวกับ `/visits`) แล้ว Workers AI แปลเป็นอีกภาษา
(ไทย ↔ อังกฤษ) ใช้ SEA-LION (`@cf/aisingapore/gemma-sea-lion-v4-27b-it`) ก่อน
ถ้าไม่ผ่านค่อยใช้ Llama 3.3 70B

เมนชัน `@{…}` แท็ก `#{…}` และลิงก์ `[คำ](url)` ถูกเปลี่ยนเป็นตัวแทนมีเลขกำกับก่อนส่งให้โมเดล
แล้วใส่กลับหลังแปล คำตอบไหนทำตัวแทนหายหรือมีเกินมา จะไม่ถูกใช้ ใช้ binding `AI`
ใน `wrangler.toml` ไม่ต้องตั้ง secret เพิ่ม (คิดตามโควตา Workers AI ฟรีวันละ 10,000 neurons
ประวัติหนึ่งเรื่องใช้ไม่กี่ร้อย)

## ตรวจว่าทำงานไหม

```bash
curl 'https://api.48thdb.com/?debug=1'
```

ควรได้แบบนี้

```json
{ "checked": "2026-09-21T15:52:00.473Z",
  "youtube": [ { "group": "cgm48", "title": "CGM48 POP UP LIVE ON TOUR", "url": "https://www.youtube.com/watch?v=..." } ],
  "source": "worker",
  "debug": { "fresh": true, "failed": 0 } }
```

- `youtube` ว่างแปลว่าไม่มีช่องไหนไลฟ์อยู่
- `failed` มากกว่า 0 แปลว่า YouTube ปฏิเสธคำขอ Worker จะใช้คำตอบล่าสุดต่อไปอีก 5 นาที

## แก้ไขหรือ deploy ใหม่

```bash
cd worker
npm_config_cache="$HOME/.npm-wrangler" npx wrangler deploy
```

(ใส่ `npm_config_cache` เพราะโฟลเดอร์ `~/.npm` ของเครื่องนี้มีไฟล์ของ root ค้างอยู่
npm จึงเขียนแคชปกติไม่ได้ ถ้าแก้ด้วย `sudo chown -R 501:20 "$HOME/.npm"` แล้ว
จะตัดส่วนนี้ออกก็ได้)

**ก่อน deploy ดูก่อนว่าตัวที่ออนไลน์อยู่มาจาก commit ไหน** (Actions → Deploy Worker → รันล่าสุดที่ผ่าน) เพราะอาจขึ้นจากกิ่งที่ยังไม่รวมเข้า main
`git diff <commit นั้น> origin/main -- worker` ต้องเหลือแค่ที่เราแก้ (25 ธ.ค. 2026: ตัวที่ออนไลน์มีหลังบ้านของการ์ดเมมเบอร์ `cards.js` แต่ main ไม่มี
Cloudflare จึงไม่รับ: "Cannot apply new-sqlite-class migration")

ชื่อโดเมน `api.48thdb.com` ผูกไว้ใน `wrangler.toml` แล้ว deploy ใหม่ก็ยังอยู่ที่เดิม

> **ระวังเรื่อง subdomain ของ workers.dev** wrangler อาจพิมพ์ชื่อที่คุณ**พิมพ์** ไม่ใช่ชื่อที่
> Cloudflare **จดให้จริง** (ตอนติดตั้งครั้งแรก: พิมพ์ `48thdb-fn` แต่ระบบจด `48thdb`)
> เช็กชื่อจริงด้วย `npm_config_cache="$HOME/.npm-wrangler" npx wrangler subdomain`

## สร้าง CLOUDFLARE_API_TOKEN (ทำครั้งเดียว)

จำเป็นสำหรับ deploy อัตโนมัติเวลา push — รวมถึงตอนที่บอทอัปเดตสถิติไลฟ์รายคืนและสร้างไฟล์ปฏิทินใหม่

1. ไปที่ https://dash.cloudflare.com/profile/api-tokens → **Create Token**
2. เลือกเทมเพลต **Edit Cloudflare Workers** → Continue → Create Token
3. คัดลอกค่าที่ได้ (แสดงครั้งเดียว)
4. ไปที่ https://github.com/framenaldo/48thdb/settings/secrets/actions → **New repository secret**
   - Name: `CLOUDFLARE_API_TOKEN`
   - Secret: วางค่าที่คัดลอกมา
5. เสร็จแล้วสั่งรันทดสอบได้ที่แท็บ Actions → Deploy site → Run workflow

> โทเค็นนี้ไม่ต้องส่งให้ใคร วางใน GitHub โดยตรงได้เลย

## Notifications (push.js)

`/push/key`, `/push/sub`, `/push/unsub`, `/push/msg` and a cron of their own (`4-59/5 * * * *`, `pushTick`):
a reminder about 30 minutes before an event starts, from `data/push-schedule.json`. Needs the VAPID pair — the public half is
`VAPID_PUBLIC` in wrangler.toml, the private half the secret `VAPID_PRIVATE`:

    cd worker && npx wrangler secret put VAPID_PRIVATE < .vapid-private

then deploy as usual. Until both are there `/push/key` answers 503 and the page hides the button.

## นาฬิกาของงานเช็กโพสต์ iAM48 (checkClock)

cron `0 2,8,14 * * *` (09:00, 15:00, 21:00 เวลาไทย) สั่งให้งาน "Check iAM48 timeline" บน GitHub ทำงาน ต้องมี secret `GH_DISPATCH`:
GitHub fine-grained token เฉพาะ repo `48thdb` สิทธิ์ Actions: Read and write อย่างเดียว ไม่มี secret นี้ก็ข้ามไปเฉย ๆ

    cd worker && npx wrangler secret put GH_DISPATCH

ตัวเช็ก (`scripts/check-timeline.mjs`, 28 ธ.ค. 2026) ถามแอปทีละ 4 หน้า (เดิม 24 ซึ่งอาจทำให้แอปช้าเอง) แอปสะดุดก็พัก 20–160 วินาทีแล้วถามซ้ำ
เฉพาะเลขที่ไม่ตอบ ไม่เกิน 25 นาที งานบน GitHub ล้ม (และมีอีเมล) เฉพาะตอนมีโพสต์ขาดจริง หรือเช็กไม่สำเร็จติดกันครบทุก 3 รอบ

## Check-in by photo (checkin.js)

`GET /checkin` answers 405 (the page shows its check-in button only when it does); `POST /checkin` takes `{ e: <event id>, img: <base64 JPEG> }`
with the reader's Firebase ID token and answers `{ ok }` or `{ ok:false, why }`. Uses the `AI`, `IAM` and `PHOTOS` bindings. It reads
`data/push-schedule.json` for the event's window (90 min before a start to 7 h after, never an online event), checks the picture with a vision model
(`MODELS`, `PROMPT` at the top of the file; not yet tried on real event photos), and keeps no photo, only `ck:<event>:<uid>` in
KV and, in the Durable Object of `photos.js`, each picture's hash and marks (`likeness.js`), for 120 days: a picture used before, or a copy of one, is refused at
every event. The hashes kept before that (`ckh:<event>:<hash>`) are taken over the first time it is asked. Test: `node worker/.checkin-test.mjs`. The owner's account skips the window and the one-a-person rule and gets the model's raw answer back (the site shows it after a refusal),
so the model can be tried anywhere. After `wrangler deploy`: `curl -i https://api.48thdb.com/checkin` should say 405.
