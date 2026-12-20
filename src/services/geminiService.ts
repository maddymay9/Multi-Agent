import {
  AIBibleUpsert,
  AIFileOperation,
  AgentMember,
  ApiPreset,
  ApiUsageRecord,
  BackendProvider,
  ChatMessage,
  DecisionCardData,
  EngineMode,
  FileIntentMode,
  GeminiModelInfo,
  MeetingMinutesData,
  MessageMetrics,
  ProjectBibleItem,
  ProjectFile,
  ReplyQuoteRef,
  SelectionSnippet,
  SkillItem,
  TeamPreset,
  WebSourceCitation,
  WorkshopPhase,
} from '../types';
import { ParsedStreamState, parseStreamingOutput } from '../utils/streamParser';
import {
  extractAgentFileInspectRequests,
  formatSmartFilesContext,
  fulfillAgentFileInspectRequests,
} from '../utils/largeFileEngine';

export const DEFAULT_FALLBACK_MODELS: GeminiModelInfo[] = [
  {
    id: 'gemini-3.5-flash-lite',
    displayName: 'Gemini 3.5 Flash Lite',
    description: 'ตอบเร็ว เหมาะกับ Multi-Agent Studio',
  },
  {
    id: 'gemini-3-flash-preview',
    displayName: 'Gemini 3 Flash Preview',
    description: 'สมดุลระหว่างความเร็วและคุณภาพการออกแบบ',
  },
  {
    id: 'gemini-3.1-pro-preview',
    displayName: 'Gemini 3.1 Pro Preview',
    description: 'วิเคราะห์เชิงลึกสำหรับงานออกแบบและโค้ดซับซ้อน',
  },
  {
    id: 'gemini-helium',
    displayName: 'Gemini Helium',
    description: 'Next-gen reasoning model',
  },
];

export interface WorkshopPhaseMeta {
  id: WorkshopPhase;
  label: string;
  shortLabel: string;
  description: string;
  directive: string;
}

export const WORKSHOP_PHASES: WorkshopPhaseMeta[] = [
  {
    id: 'free',
    label: 'Free Discussion (คุยอิสระ)',
    shortLabel: 'คุยอิสระ',
    description: 'คุยปรึกษาและถกเถียงอย่างยืดหยุ่นตามโจทย์ของผู้ใช้',
    directive: 'โหมดคุยอิสระ: ปรับรูปแบบการวิเคราะห์และการโต้เถียงให้เหมาะกับคำถามของผู้ใช้ที่สุด',
  },
  {
    id: 'brainstorm',
    label: '1. Brainstorm (แตกไอเดีย)',
    shortLabel: '1. แตกไอเดีย',
    description: 'ขยายกรอบความคิด เสนอมุมมองหลากหลาย ต่างขั้ว และกล้าคิดนอกกรอบ',
    directive:
      'เฟส 1 — BRAINSTORM (แตกไอเดียเชิงลึก): ให้ทีมขยายกรอบความคิดอย่างเต็มที่ เสนอหลายแนวทางที่แตกต่างกันจริง (ไม่ใช่แค่เปลี่ยนคำ) ยกตัวอย่างเปรียบเทียบ แตกโครงสร้างด้วยหัวข้อและ Bullet Points อย่างละเอียด และหากมี 2-3 แนวทางหลักที่สูสี ให้สร้างการ์ด <decision> เพื่อเปรียบเทียบข้อดี/ข้อเสียและให้แต่ละคนโหวตด้วย',
  },
  {
    id: 'critique',
    label: '2. Critique (จับผิด & Stress-Test)',
    shortLabel: '2. จับผิด',
    description: 'วิจารณ์ตรงไปตรงมา ชี้ช่องโหว่ Edge Case ความน่าเบื่อ และจุดเสี่ยง',
    directive:
      'เฟส 2 — CRITIQUE & STRESS-TEST (จับผิดเชิงลึก): ให้ทีมสวมบทนักวิจารณ์อย่างตรงไปตรงมา ท้าทายทุกสมมติฐาน ชี้ช่องโหว่ (Loopholes), Edge Cases, จุดที่ผู้ใช้/ผู้เล่นจะเบื่อหรืองง, ปัญหาความสมดุล/เทคนิค พร้อมทำตารางความเสี่ยง (Risk Matrix) และเสนอวิธีแก้เชิงโครงสร้างที่เฉียบคมกว่าเดิม',
  },
  {
    id: 'blueprint',
    label: '3. Blueprint (วางโครงสร้างละเอียด)',
    shortLabel: '3. Blueprint',
    description: 'สังเคราะห์ข้อสรุปเป็นโครงร่าง สเปก สถาปัตยกรรม และแผนงานเป็นระบบ',
    directive:
      'เฟส 3 — BLUEPRINT & ARCHITECTURE (วางโครงร่างระดับสเปก): สังเคราะห์ไอเดียที่ตกลงกันแล้วให้กลายเป็นโครงสร้างที่เป็นระบบ มีลำดับขั้นชัดเจน ใช้หัวข้อ Markdown (## / ###), ตารางสเปก, ลำดับโฟลว์ (Core Loop / State Flow / แผนภาพ ```mermaid), ตัวเลขสมดุลเบื้องต้น และรายการ Checklist พร้อมเสนอสร้าง/อัปเดตไฟล์ Blueprint หากข้อมูลพร้อมลงเอกสารแล้ว',
  },
  {
    id: 'production',
    label: '4. Production (ลงมือเขียนไฟล์/โค้ด)',
    shortLabel: '4. ลงมือทำ',
    description: 'ผลิตเอกสารฉบับสมบูรณ์ โค้ด JSON หรือเนื้อหาใช้งานจริงลง Workbench',
    directive:
      'เฟส 4 — PRODUCTION (ผลิตชิ้นงานจริง): โฟกัสที่การแปลง Blueprint เป็นชิ้นงานจริงที่ครบถ้วน สมบูรณ์ ใช้งานได้ทันที (โค้ด, JSON Card, GDD ฉบับเต็ม, HTML Prototype) ตรวจสอบความถูกต้องและพร้อมเสนอหรืออัปเดตไฟล์ลง Workbench',
  },
];

function estimateTokens(text: string): number {
  if (!text) return 0;
  // Rough bilingual Thai + English heuristic (~3.2 chars per token)
  return Math.max(1, Math.round(text.length / 3.2));
}

function isRetryableFallbackError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  if (msg.includes('ยกเลิกการสร้างคำตอบ')) return false;
  return (
    msg.includes('429') ||
    msg.includes('502') ||
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('overloaded') ||
    msg.includes('timeout') ||
    msg.includes('ใช้เวลาตอบเกิน')
  );
}

export async function checkServerGeminiStatus(): Promise<{ serverKeyConfigured: boolean }> {
  try {
    const res = await fetch('/api/gemini/status');
    if (!res.ok) return { serverKeyConfigured: false };
    const data = await res.json();
    return { serverKeyConfigured: Boolean(data?.serverKeyConfigured) };
  } catch {
    return { serverKeyConfigured: false };
  }
}

export async function syncBackendModels(params: {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
}): Promise<GeminiModelInfo[]> {
  const response = await fetch('/api/gemini/models', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: params.provider,
      baseUrl: params.baseUrl.trim(),
      apiKey: params.apiKey.trim(),
    }),
  });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data?.error || `ไม่สามารถดึงรายชื่อโมเดลได้ (HTTP ${response.status})`);
  }

  const models: GeminiModelInfo[] = Array.isArray(data?.models) ? data.models : [];
  if (models.length === 0) {
    throw new Error('ไม่พบรายชื่อโมเดลจาก Backend/Proxy นี้');
  }

  return models;
}

export interface ConnectionTestResult {
  ok: boolean;
  latencyMs: number;
  replyText?: string;
  error?: string;
}

export async function testBackendConnection(params: {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  modelId: string;
}): Promise<ConnectionTestResult> {
  const cleanModel = params.modelId.replace(/^models\//, '').trim();
  if (!cleanModel) {
    return {
      ok: false,
      latencyMs: 0,
      error: 'กรุณาเลือกหรือพิมพ์ชื่อโมเดลก่อนทดสอบการเชื่อมต่อ',
    };
  }

  const start = performance.now();
  try {
    const response = await fetch('/api/gemini/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: params.provider,
        baseUrl: params.baseUrl.trim(),
        apiKey: params.apiKey.trim(),
        model: cleanModel,
      }),
    });
    const clientMs = Math.round(performance.now() - start);
    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data?.ok) {
      return {
        ok: false,
        latencyMs: typeof data?.latencyMs === 'number' ? data.latencyMs : clientMs,
        error: data?.error || `HTTP ${response.status}`,
      };
    }

    return {
      ok: true,
      latencyMs: typeof data?.latencyMs === 'number' ? data.latencyMs : clientMs,
      replyText: data?.replyText || 'OK',
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - start),
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

function getFileOpsInstruction(fileIntentMode: FileIntentMode): string {
  if (fileIntentMode === 'chat-only') {
    return `กติกาไฟล์โปรเจค (โหมดคุยอย่างเดียว):
- ห้ามส่งแท็ก <file_op> โดยเด็ดขาด โฟกัสที่การวิเคราะห์และถกเถียงเชิงลึกในแชทเท่านั้น`;
  }

  if (fileIntentMode === 'auto-apply') {
    return `กติกาไฟล์โปรเจค (โหมดเขียนลงไฟล์ทันที):
- เมื่อมีการร่างเอกสาร โค้ด หรือแก้ไขไฟล์ ให้ส่งแท็ก <file_op mode="apply" action="create|overwrite|patch" filename="ชื่อไฟล์" summary="คำอธิบาย"> ด้านล่างสุดหลังจบการสนทนา
- หากเป็นแค่การทักทายหรือยังไม่มีเนื้อหาลงไฟล์ ไม่ต้องส่ง <file_op>`;
  }

  return `กติกาการจัดการไฟล์แบบอัตโนมัติอัจฉริยะ (Auto-Intent File Director):
คุณต้องประเมินเจตนาและจังหวะของบทสนทนาเองอย่างชาญฉลาดเป็น 3 กรณี:
1. **ยังอยู่ระหว่างคุย/ปรึกษา/แตกไอเดียเบื้องต้น**: ไม่ต้องส่งแท็ก <file_op> เลย — โฟกัสที่การคุยและวิเคราะห์ให้ลึกเต็มที่ก่อน
2. **ไอเดียเริ่มตกผลึก หรือมีร่างเอกสาร/โค้ด/Blueprint ที่ควรขึ้นเป็นไฟล์ให้ผู้ใช้ตรวจ**: ส่งแท็ก <file_op mode="propose" action="create|overwrite|patch" filename="..." summary="..."> เพื่อให้ระบบขึ้นการ์ด Proposal พร้อม Diff ให้ผู้ใช้กด Accept / Reject เอง
3. **ผู้ใช้สั่งชัดเจนให้เขียน/สร้าง/แก้ไขไฟล์ทันที** (เช่น "เขียนลงไฟล์เลย", "อัปเดต GDD ให้หน่อย", "แก้โค้ดท่อนนี้"): ส่งแท็ก <file_op mode="apply" action="create|overwrite|patch" filename="..." summary="..."> (หรือ mode="propose" หากเป็นการแก้ใหญ่ที่มีความเสี่ยง)

รูปแบบแท็ก <file_op>:
- สำหรับสร้างใหม่หรือเขียนทับทั้งไฟล์:
<file_op mode="propose" action="create" filename="docs/blueprint.md" summary="ร่างโครงสร้างโปรเจค">
เนื้อหาไฟล์เต็มรูปแบบ (ไม่ต้องครอบด้วย \`\`\` หรือ escape JSON)
</file_op>
- สำหรับแก้เฉพาะจุด (patch):
<file_op mode="propose" action="patch" filename="GDD.md" summary="ปรับสูตรค่า Oxygen">
<patch>
<target>ข้อความเดิมในไฟล์ตรงเป๊ะทุกตัวอักษร</target>
<replacement>ข้อความใหม่ที่ต้องการแทนที่</replacement>
</patch>
</file_op>
- สำหรับไฟล์ .json เนื้อหาต้องเป็น Valid JSON เสมอ`;
}

const DECISION_TAG_GUIDE = `การ์ดเปรียบเทียบทางเลือกและโหวต (<decision>):
- เมื่อทีมถกเถียงแล้วมีทางเลือกหลัก 2–3 แนวทางที่สูสี หรือผู้ใช้ขอให้เปรียบเทียบทางเลือก/ช่วยตัดสินใจ ให้แนบแท็ก <decision> ไว้ท้ายเทิร์น (ไม่จำเป็นต้องใส่ทุกรอบ ใส่เฉพาะตอนมีทางเลือกให้ตัดสินใจจริง):
<decision title="หัวข้อที่ต้องตัดสินใจ">
<summary>สรุปแกนหลักของทางเลือกสั้นๆ</summary>
<option id="A" label="ชื่อแนวทางที่ 1">
<pros>ข้อดี 1 | ข้อดี 2</pros>
<cons>ข้อเสีย 1 | ข้อเสีย 2</cons>
<risk>ความเสี่ยงหลักที่ต้องระวัง</risk>
<vote speaker="ชื่อสมาชิก">เหตุผลสั้นๆ ที่โหวตแนวทางนี้</vote>
</option>
<option id="B" label="ชื่อแนวทางที่ 2">
<pros>ข้อดี 1 | ข้อดี 2</pros>
<cons>ข้อเสีย 1 | ข้อเสีย 2</cons>
<risk>ความเสี่ยงหลัก</risk>
<vote speaker="ชื่อสมาชิก">เหตุผลสั้นๆ</vote>
</option>
</decision>`;

const BIBLE_UPSERT_TAG_GUIDE = `อัปเดต Project Bible อัตโนมัติ (<bible_upsert>):
- เมื่อเปิดใช้สกิล /bible-curator หรือผู้ใช้สั่งให้จดจำ/อัปเดตข้อตกลงสำคัญลง Project Bible ให้แนบแท็ก <bible_upsert> ท้ายเทิร์นได้ (ระบบจะบันทึกหรืออัปเดตหัวข้อซ้ำลง Project Bible ให้อัตโนมัติ):
<bible_upsert category="core|decision|lore|tech|constraint|note" title="หัวข้อสั้นชัดไม่เกิน 45 ตัวอักษร">
สรุปสาระสำคัญ กฎเหล็ก หรือสเปกที่ทีมตกลงร่วมกันและต้องยึดถือข้ามแชท
</bible_upsert>`;

function buildSkillsDirectiveSection(activeSkills?: SkillItem[]): string {
  if (!activeSkills || activeSkills.length === 0) return '';
  return `\n\n=== ACTIVE STUDIO SKILLS (คำสั่งพิเศษที่ผู้ใช้เปิดใช้งานในรอบนี้ — ต้องปฏิบัติตามอย่างเคร่งครัด) ===\n${activeSkills
    .map(
      (s, i) =>
        `${i + 1}. [/${s.slug} — ${s.name}]\n${s.promptDirective}`
    )
    .join('\n\n')}`;
}

function buildXmlStreamSystemInstruction(
  team: TeamPreset,
  fileIntentMode: FileIntentMode,
  workshopPhase: WorkshopPhase,
  mentionedNames?: string[],
  activeSkills?: SkillItem[]
): string {
  const activeMembers = team.members.filter((m) => !m.muted);
  const memberRoster = activeMembers
    .map(
      (m, idx) =>
        `${idx + 1}. ชื่อ: "${m.name}" | ตำแหน่ง: "${m.role}"\n   บุคลิกและหน้าที่: ${m.systemPrompt}`
    )
    .join('\n\n');

  const phaseMeta = WORKSHOP_PHASES.find((p) => p.id === workshopPhase) || WORKSHOP_PHASES[0];

  const hasLargeRoster = activeMembers.length >= 4;
  const pacingHint = hasLargeRoster
    ? `\n   - **การคุมความยาวกันถูกตัดจบ (สำคัญมาก!):** ทีมนี้มีสมาชิก ${activeMembers.length} คน — ให้เลือก 3–4 คนที่ตรงประเด็นที่สุด (หรือพูดครบแบบกระชับคมชัด คนละ 120–260 คำ) เพื่อให้จบเทิร์นอย่างสมบูรณ์ครบถ้วนและไม่โดนตัดกลางประโยคเพราะติดเพดาน Output Token`
    : '';

  const mentionRule =
    mentionedNames && mentionedNames.length > 0
      ? `2. **กฎการ @Mention (สำคัญมาก)**: ผู้ใช้ระบุเรียกเจาะจงถึง **${mentionedNames.join(', ')}** — ให้เฉพาะตัวละครที่ถูก @Mention ออกมาตอบ วิเคราะห์เจาะลึก หรือถกเถียงกันเองอย่างเต็มที่ (สามารถส่งหลายข้อความโต้ตอบกันได้) โดยไม่จำเป็นต้องให้สมาชิกอื่นที่ไม่ได้ถูกเรียกพูดแทรก ยกเว้นจำเป็นจริงๆ`
      : `2. **แยกบทพูดของแต่ละตัวละครชัดเจน + ถกเถียงกันจริง**:
   - สมาชิกที่ Active ในทีมนี้คือ: ${activeMembers.map((m) => m.name).join(', ')} (ห้ามให้สมาชิกที่ Mute พูด)
   - ตัวละครเดิมสามารถย้อนกลับมาโต้เถียง/ตอบกลับเพื่อนร่วมทีมได้ในเทิร์นเดียว แต่ **ต้องแยกเป็นแท็ก \`<message>\` ใหม่ทุกครั้งที่เปลี่ยนคนพูด**${pacingHint}`;

  return `คุณคือระบบห้องระดมสมองและสตูดิโอออกแบบเชิงลึกแบบ Multi-Agent สำหรับทีม "${team.name}"
สมาชิกที่เปิดเสียง (Active) ในรอบนี้มี ${activeMembers.length} คน:

${memberRoster}

=== โหมดเฟสการทำงานปัจจุบัน ===
${phaseMeta.directive}${buildSkillsDirectiveSection(activeSkills)}

=== กติกาความลึก สไตล์ Markdown และการถกเถียง (สำคัญมากที่สุด!) ===
1. **วิเคราะห์ให้คม มีสาระ และเป็นโครงสร้างอ่านง่าย:**
   - ใช้ **Rich Markdown** เต็มรูปแบบ: หัวข้อ \`## / ###\`, รายการ (\`1.\`, \`-\`), ตาราง Markdown, แผนภาพ \`\`\`mermaid ... \`\`\`, โค้ด UI \`\`\`html ... \`\`\` (พร้อม Tailwind CSS เมื่อต้องออกแบบหน้าจอ) ได้เต็มที่
   - เจาะประเด็นเป็นรูปธรรม ยกตัวอย่างจริง ตัวเลข หรือโครงร่างที่จับต้องได้ ไม่ชมลอยๆ
${mentionRule}
3. **ใช้ภาษาเดียวกับผู้ใช้** (หากผู้ใช้พิมพ์ภาษาไทย ให้คุยเป็นภาษาไทยที่ลื่นไหล มีบุคลิกและน้ำเสียงต่างกันชัดในแต่ละคน)

${getFileOpsInstruction(fileIntentMode)}

${DECISION_TAG_GUIDE}

${BIBLE_UPSERT_TAG_GUIDE}

=== รูปแบบเอาต์พุตบังคับ (XML Tag Stream — กฎเหล็กเด็ดขาด!) ===
- **ห้ามรวมคำพูดของหลายคนไว้ใน \`<message>\` เดียวเด็ดขาด!**
- ทุกครั้งที่เปลี่ยนตัวละคร **ต้อง** ปิด \`</message>\` ของคนก่อนหน้า และเปิด \`<message speaker="ชื่อสมาชิก" role="ตำแหน่ง">\` ใหม่เสมอ (ต้องมีอย่างน้อย 2 แท็ก \`<message>\` เมื่อมีสมาชิก Active มากกว่า 1 คน)
- **ห้าม** เขียนข้อความสนทนาไว้นอกแท็ก \`<message>\` และ **ห้าม** ครอบทั้งคำตอบด้วย \`\`\`xml หรือ JSON
- เขียน Markdown อิสระด้านในแท็กได้เลย ไม่ต้อง escape ใดๆ และ **ต้องเขียนให้จบสมบูรณ์ห้ามค้างกลางหัวข้อ**

ตัวอย่างโครงสร้างที่ถูกต้อง (ใช้ชื่อจริงของสมาชิกในทีมนี้):

<message speaker="${activeMembers[0]?.name || 'Kira'}" role="${activeMembers[0]?.role || 'Lead'}">
เนื้อหา Markdown เชิงลึกของ ${activeMembers[0]?.name || 'สมาชิกคนที่ 1'}...
</message>

<message speaker="${activeMembers[1]?.name || activeMembers[0]?.name || 'Dev'}" role="${activeMembers[1]?.role || activeMembers[0]?.role || 'Member'}">
เนื้อหาโต้ตอบ แย้ง หรือขยายความจาก ${activeMembers[1]?.name || 'สมาชิกคนที่ 2'}...
</message>

(ทำซ้ำ \`<message speaker="..." role="...">...</message>\` ต่อไปเรื่อยๆ ตามจังหวะการถกเถียง แล้วค่อยต่อท้ายด้วย \`<decision>\`, \`<bible_upsert>\` และ/หรือ \`<file_op>\` ท้ายสุดเฉพาะเมื่อเหมาะสม)`;
}

function buildRoundtableAgentSystemInstruction(
  team: TeamPreset,
  member: AgentMember,
  isLastSpeaker: boolean,
  fileIntentMode: FileIntentMode,
  workshopPhase: WorkshopPhase,
  activeSkills?: SkillItem[]
): string {
  const phaseMeta = WORKSHOP_PHASES.find((p) => p.id === workshopPhase) || WORKSHOP_PHASES[0];
  const teammates = team.members
    .filter((m) => !m.muted && m.id !== member.id)
    .map((m) => `- ${m.name} (${m.role})`)
    .join('\n');

  return `คุณกำลังสวมบทบาทเป็น "${member.name}" ตำแหน่ง "${member.role}" ในทีม "${team.name}" (โหมดเจาะลึกรายบุคคล / Deep Roundtable)

บุคลิก ความเชี่ยวชาญ และสไตล์ของคุณ:
${member.systemPrompt}

เพื่อนร่วมทีมที่ร่วมวงอยู่ในห้องนี้:
${teammates || '(ไม่มีสมาชิกอื่น)'}

เฟสการทำงานปัจจุบัน:
${phaseMeta.directive}${buildSkillsDirectiveSection(activeSkills)}

กติกาการตอบในโหมดเจาะลึกรายบุคคล:
1. **ตอบในฐานะ "${member.name}" เท่านั้น** ห้ามสวมบทพูดแทนเพื่อนร่วมทีมคนอื่น
2. **จัดเต็มความลึกและคุณภาพระดับผู้เชี่ยวชาญ**: เขียนยาว ละเอียด เป็นโครงสร้าง **Rich Markdown** เต็มรูปแบบ (หัวข้อ \`## / ###\`, เว้นบรรทัดอ่านง่าย, เรียงข้อ, ตารางเปรียบเทียบ, แผนภาพ \`\`\`mermaid, ตัวอย่างจริง, โค้ดบล็อกได้ตามเหมาะ) ห้ามตอบสั้นทื่อ
3. **โต้ตอบกับเพื่อนร่วมทีมจริง**: อ้างอิงชื่อเพื่อนร่วมทีมที่พูดก่อนหน้าในรอบเดียวกันหรือในประวัติแชท ชี้จุดที่เห็นด้วย จุดที่ขอค้าน หรือต่อยอดให้เฉียบคมขึ้น
4. ใช้ภาษาเดียวกับผู้ใช้
${
  isLastSpeaker
    ? `\nเนื่องจากคุณเป็นผู้พูดคนสุดท้ายของรอบนี้ (หรือถูกเรียกพูดแทรกโดยตรง):\n${getFileOpsInstruction(fileIntentMode)}\n\n${DECISION_TAG_GUIDE}\n\n${BIBLE_UPSERT_TAG_GUIDE}\n(เขียนบทวิเคราะห์ของคุณเป็น Markdown ปกติก่อน แล้วค่อยต่อท้ายด้วย <decision>, <bible_upsert> หรือ <file_op> เฉพาะเมื่อเหมาะสม)`
    : `\nรอบนี้โฟกัสที่บทวิเคราะห์และการถกเถียงเชิงลึกของคุณในรูปแบบ Markdown เต็มรูปแบบ (ไม่ต้องใส่แท็ก <message> หรือ <file_op>)`
}`;
}

function buildSharedContextPrompt(params: {
  history: ChatMessage[];
  files: ProjectFile[];
  bible: ProjectBibleItem[];
  userPrompt: string;
  snippet?: SelectionSnippet;
  replyTo?: ReplyQuoteRef;
  isContinueDebate?: boolean;
  sameTurnMessages?: Array<{ speaker: string; role: string; content: string }>;
  customDirective?: string;
  debateRoundInfo?: { current: number; total: number };
  extraInspectContext?: string;
  xmlSpeakerReminder?: string[];
}): { promptText: string; hasLargeFiles: boolean } {
  const {
    history,
    files,
    bible,
    userPrompt,
    snippet,
    replyTo,
    isContinueDebate,
    sameTurnMessages,
    customDirective,
    debateRoundInfo,
    extraInspectContext,
    xmlSpeakerReminder,
  } = params;

  const activeBible = bible.filter((b) => b.enabled);
  const bibleSection =
    activeBible.length === 0
      ? ''
      : `=== PROJECT BIBLE & ความจำหลักที่ผู้ใช้ปักหมุดไว้ (ต้องยึดถือและห้ามขัดแย้ง) ===
${activeBible
  .map((b, i) => `${i + 1}. [${b.category.toUpperCase()}] ${b.title}\n${b.content}`)
  .join('\n\n')}\n\n`;

  const smartFiles = formatSmartFilesContext(files);

  const recentHistory = history
    .filter((m) => m.senderType !== 'system' && !m.isError)
    .slice(-28)
    .map((m) => {
      const prefix =
        m.senderType === 'user'
          ? '[USER / DIRECTOR]'
          : `[${m.speaker}${m.role ? ` - ${m.role}` : ''}]`;
      const replyNote = m.replyTo
        ? `\n  (อ้างอิงข้อความของ ${m.replyTo.speaker}: "${m.replyTo.excerpt.slice(0, 220)}")`
        : '';
      const snippetNote = m.snippetRef
        ? `\n  (แนบท่อนจาก ${m.snippetRef.filename} บรรทัด ${m.snippetRef.startLine}-${m.snippetRef.endLine}):\n  \`\`\`\n  ${m.snippetRef.text}\n  \`\`\``
        : '';
      return `${prefix}:${replyNote}\n${m.content}${snippetNote}`;
    })
    .join('\n\n---\n\n');

  const sameTurnSection =
    sameTurnMessages && sameTurnMessages.length > 0
      ? `\n\n=== ความเห็นของเพื่อนร่วมทีมที่เพิ่งพูดไปในรอบเดียวกันนี้ (ให้อ่านและโต้ตอบ/ต่อยอดจริง) ===\n${sameTurnMessages
          .map((m) => `[${m.speaker} - ${m.role}]:\n${m.content}`)
          .join('\n\n---\n\n')}`
      : '';

  const replySection = replyTo
    ? `\n\n[ผู้ใช้กำลัง Reply อ้างอิง${replyTo.isSelection ? 'ท่อนข้อความที่คลุมเลือกไว้' : 'ข้อความเดิม'}ของ "${replyTo.speaker}"${replyTo.role ? ` (${replyTo.role})` : ''}]:\n> ${replyTo.excerpt}\n(กรุณาตอบเจาะจงและเชื่อมโยงกับประเด็นที่อ้างอิงนี้เป็นหลัก)`
    : '';

  const snippetSection = snippet
    ? `\n\n[ท่อนข้อความที่ผู้ใช้ส่งมาจากไฟล์ "${snippet.filename}" บรรทัด ${snippet.startLine}-${snippet.endLine}]:\n\`\`\`\n${snippet.text}\n\`\`\``
    : '';

  const inspectSection = extraInspectContext
    ? `\n\n=== ผลการดึงช่วงบรรทัด/ค้นหาจากไฟล์ขนาดใหญ่ที่ทีมร้องขอ ===\n${extraInspectContext}\n(ใช้ข้อมูลด้านบนตอบคำถามและเสนอแผน/Patch ให้แม่นยำ ไม่ต้องส่ง <read_range> หรือ <search_file> ซ้ำอีก)`
    : '';

  let directive = '';
  if (customDirective) {
    directive = customDirective;
  } else if (debateRoundInfo) {
    const isFinal = debateRoundInfo.current >= debateRoundInfo.total;
    const roundGuidance = isFinal
      ? `นี่คือ **Auto-Debate รอบสุดท้าย (${debateRoundInfo.current}/${debateRoundInfo.total})** — ให้ทีมขมวดปมประเด็นที่ถกเถียงทั้งหมด สรุปข้อตกลงที่ตกผลึก ชี้ทางเลือกหลักที่ยังสูสีด้วยการ์ด <decision> (ถ้ามี) และเสนอแผนปฏิบัติการหรือร่างไฟล์ Proposal ที่พร้อมให้ Director ตัดสินใจ`
      : `นี่คือ **Auto-Debate รอบที่ ${debateRoundInfo.current} จาก ${debateRoundInfo.total}** — ห้ามพูดซ้ำของเดิม! ให้ทีมขุดลึกลงไปอีกระดับ ท้าทายจุดอ่อนของข้อเสนอในรอบก่อนหน้า ยกกรณีศึกษาหรือ Edge Case ใหม่มาโต้แย้งกันอย่างเข้มข้น`;
    directive = userPrompt
      ? `[Director แทรกกลางวงในรอบนี้]:\n${userPrompt}${replySection}${snippetSection}\n\n${roundGuidance}`
      : roundGuidance;
  } else if (isContinueDebate) {
    directive =
      'คำสั่งรอบนี้: ให้ทีมถกเถียง ขุดลึก ท้าทายสมมติฐาน ชี้ช่องโหว่ และต่อยอดประเด็นล่าสุดกันต่ออย่างเข้มข้นหลายจังหวะให้ได้ข้อสรุปหรือทางเลือกที่เฉียบคมขึ้น (ตัวละครเดิมพูดซ้ำโต้กลับกันได้)';
  } else {
    directive = `ข้อความล่าสุดจากผู้ใช้:\n${userPrompt}${replySection}${snippetSection}`;
  }

  const xmlFormatReminder =
    xmlSpeakerReminder && xmlSpeakerReminder.length > 0
      ? `\n\n[ย้ำรูปแบบเอาต์พุต: แยกคำพูดของสมาชิกแต่ละคน (${xmlSpeakerReminder.join(', ')}) ออกเป็นบล็อก <message speaker="ชื่อสมาชิก" role="ตำแหน่ง">...</message> แยกกันทีละคนเสมอ ห้ามรวมหลายคนไว้ในข้อความเดียว และอย่าลืมปิด </message> ก่อนขึ้นคนถัดไป]`
      : '';

  return {
    promptText: `${bibleSection}=== ไฟล์โปรเจคที่อยู่ใน Context ปัจจุบัน ===
${smartFiles.text}${inspectSection}

=== ประวัติการสนทนาล่าสุด ===
${recentHistory || '(เพิ่งเริ่มการสนทนา)'}${sameTurnSection}

=== รอบปัจจุบัน ===
${directive}${xmlFormatReminder}`,
    hasLargeFiles: smartFiles.hasLargeFiles,
  };
}

interface SseStreamResult {
  text: string;
  sources: WebSourceCitation[];
  modelUsed: string;
  usedFallback: boolean;
  metrics: MessageMetrics;
}

async function executeSingleSseCall(params: {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
  presetName: string;
  sessionId?: string;
  teamId?: string;
  temperature?: number;
  enableGoogleSearch?: boolean;
  systemInstruction: string;
  promptText: string;
  signal?: AbortSignal;
  usedFallback?: boolean;
  onRawText: (fullTextSoFar: string, sourcesSoFar: WebSourceCitation[]) => void;
  onUsageRecord?: (record: ApiUsageRecord) => void;
}): Promise<SseStreamResult> {
  const startMs = performance.now();
  let firstTokenMs: number | undefined;
  let exactUsage:
    | { inputTokens: number; outputTokens: number; totalTokens: number; isExact: boolean }
    | undefined;
  let streamNotice: string | undefined;
  let finishReason: string | undefined;

  const timeoutController = new AbortController();
  const timeoutId = window.setTimeout(() => timeoutController.abort('timeout'), 215000);
  const onExternalAbort = () => timeoutController.abort('user_cancelled');
  params.signal?.addEventListener('abort', onExternalAbort);

  const cleanModel = params.model.replace(/^models\//, '').trim() || 'gemini-3.5-flash-lite';
  const estIn = estimateTokens(params.systemInstruction + params.promptText);

  const detectLikelyTruncated = (outText: string): boolean => {
    const fr = (finishReason || '').toLowerCase();
    if (fr === 'length' || fr === 'max_tokens' || fr === 'max_output_tokens') return true;
    const trimmed = outText.trim();
    if (trimmed.length < 180) return false;
    // Ends abruptly with empty Markdown heading like "####" or "### "
    if (/(?:^|\n)#{1,6}\s*$/.test(trimmed)) return true;
    // Unclosed fenced code block
    const fenceCount = (trimmed.match(/```/g) || []).length;
    if (fenceCount % 2 === 1) return true;
    // Unclosed <message> tag on a long output
    const openMsgs = (trimmed.match(/<message\b/gi) || []).length;
    const closeMsgs = (trimmed.match(/<\/message>/gi) || []).length;
    if (openMsgs > closeMsgs && trimmed.length > 1500) return true;
    return false;
  };

  const emitUsage = (status: 'ok' | 'error', outText: string): MessageMetrics => {
    const latencyMs = Math.round(performance.now() - startMs);
    const inputTokens = exactUsage?.inputTokens ?? estIn;
    const outputTokens = exactUsage?.outputTokens ?? estimateTokens(outText);
    const totalTokens = exactUsage?.totalTokens ?? inputTokens + outputTokens;
    const isExact = Boolean(exactUsage?.isExact);
    const truncated = status === 'ok' && detectLikelyTruncated(outText);

    params.onUsageRecord?.({
      id: `usage-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      presetName: params.presetName || 'Default',
      provider: params.provider,
      model: cleanModel,
      latencyMs,
      firstTokenMs,
      estInputTokens: inputTokens,
      estOutputTokens: outputTokens,
      isExactTokens: isExact,
      sessionId: params.sessionId,
      teamId: params.teamId,
      status,
      usedFallback: params.usedFallback,
    });

    return {
      latencyMs,
      firstTokenMs,
      inputTokens,
      outputTokens,
      totalTokens,
      isExact,
      presetName: params.presetName || 'Default',
      usedFallback: params.usedFallback,
      notice: streamNotice,
      truncated,
      finishReason,
    };
  };

  let response: Response;
  try {
    response = await fetch('/api/gemini/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: timeoutController.signal,
      body: JSON.stringify({
        provider: params.provider,
        baseUrl: params.baseUrl.trim(),
        apiKey: params.apiKey.trim(),
        model: cleanModel,
        temperature: params.temperature,
        enableGoogleSearch: Boolean(params.enableGoogleSearch),
        systemInstruction: params.systemInstruction,
        promptText: params.promptText,
      }),
    });
  } catch (err) {
    window.clearTimeout(timeoutId);
    params.signal?.removeEventListener('abort', onExternalAbort);
    emitUsage('error', '');
    if (timeoutController.signal.aborted) {
      if (timeoutController.signal.reason === 'user_cancelled') {
        throw new Error('ยกเลิกการสร้างคำตอบแล้ว');
      }
      throw new Error(
        `โมเดล "${cleanModel}" ใช้เวลาตอบเกิน 3.5 นาที — ลองเปลี่ยนโมเดลหรือตรวจสอบ Proxy`
      );
    }
    throw err;
  }

  let accumulated = '';
  const collectedSources: WebSourceCitation[] = [];
  const seenUrls = new Set<string>();

  try {
    const contentType = response.headers.get('content-type') || '';
    if (!response.ok || contentType.includes('application/json')) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.error || `Backend API Error (HTTP ${response.status})`);
    }

    if (!response.body) {
      throw new Error('ไม่ได้รับ Stream จากเซิร์ฟเวอร์');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop() ?? '';

      for (const evt of events) {
        const lines = evt.split('\n');
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payloadStr = trimmed.slice(5).trim();
          if (!payloadStr) continue;
          let parsed: {
            delta?: string;
            done?: boolean;
            error?: string;
            sources?: WebSourceCitation[];
            usage?: {
              inputTokens?: number;
              outputTokens?: number;
              totalTokens?: number;
              isExact?: boolean;
            };
            notice?: string;
            finishReason?: string;
          };
          try {
            parsed = JSON.parse(payloadStr);
          } catch {
            continue;
          }
          if (parsed.error) {
            throw new Error(parsed.error);
          }
          if (parsed.usage && (parsed.usage.inputTokens || parsed.usage.outputTokens)) {
            const inp = Number(parsed.usage.inputTokens || 0);
            const out = Number(parsed.usage.outputTokens || 0);
            exactUsage = {
              inputTokens: inp,
              outputTokens: out,
              totalTokens: Number(parsed.usage.totalTokens || inp + out),
              isExact: Boolean(parsed.usage.isExact),
            };
          }
          if (typeof parsed.finishReason === 'string' && parsed.finishReason.trim()) {
            finishReason = parsed.finishReason.trim();
          }
          if (typeof parsed.notice === 'string' && parsed.notice.trim()) {
            streamNotice = parsed.notice.trim();
          }
          if (Array.isArray(parsed.sources)) {
            for (const src of parsed.sources) {
              if (src?.url && !seenUrls.has(src.url)) {
                seenUrls.add(src.url);
                collectedSources.push({ url: src.url, title: src.title });
              }
            }
            params.onRawText(accumulated, [...collectedSources]);
          }
          if (parsed.delta) {
            if (firstTokenMs === undefined) {
              firstTokenMs = Math.round(performance.now() - startMs);
            }
            accumulated += parsed.delta;
            params.onRawText(accumulated, [...collectedSources]);
          }
        }
      }
    }

    const metrics = emitUsage('ok', accumulated);
    return {
      text: accumulated,
      sources: collectedSources,
      modelUsed: cleanModel,
      usedFallback: Boolean(params.usedFallback),
      metrics,
    };
  } catch (err) {
    emitUsage('error', accumulated);
    if (timeoutController.signal.aborted) {
      if (timeoutController.signal.reason === 'user_cancelled') {
        throw new Error('ยกเลิกการสร้างคำตอบแล้ว');
      }
      throw new Error(
        `โมเดล "${cleanModel}" ใช้เวลาตอบเกิน 3.5 นาที — ลองเปลี่ยนโมเดลหรือตรวจสอบ Proxy`
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
    params.signal?.removeEventListener('abort', onExternalAbort);
  }
}

async function fetchSseWithFallback(params: {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
  presetName: string;
  sessionId?: string;
  teamId?: string;
  fallbackPreset?: ApiPreset;
  temperature?: number;
  enableGoogleSearch?: boolean;
  systemInstruction: string;
  promptText: string;
  signal?: AbortSignal;
  onRawText: (fullTextSoFar: string, sourcesSoFar: WebSourceCitation[]) => void;
  onUsageRecord?: (record: ApiUsageRecord) => void;
}): Promise<SseStreamResult> {
  try {
    return await executeSingleSseCall({
      ...params,
      usedFallback: false,
    });
  } catch (err) {
    if (params.fallbackPreset && isRetryableFallbackError(err) && !params.signal?.aborted) {
      const fb = params.fallbackPreset;
      return await executeSingleSseCall({
        provider: fb.provider,
        baseUrl: fb.baseUrl,
        apiKey: fb.apiKey,
        model: fb.selectedModel,
        presetName: `${fb.name} (Fallback)`,
        sessionId: params.sessionId,
        teamId: params.teamId,
        temperature: params.temperature,
        enableGoogleSearch: params.enableGoogleSearch && fb.provider === 'gemini',
        systemInstruction: params.systemInstruction,
        promptText: params.promptText,
        signal: params.signal,
        usedFallback: true,
        onRawText: params.onRawText,
        onUsageRecord: params.onUsageRecord,
      });
    }
    throw err;
  }
}

export interface StreamProgressPayload {
  messages: Array<{
    speaker: string;
    role: string;
    content: string;
    isStreaming: boolean;
    modelUsed?: string;
    sources?: WebSourceCitation[];
  }>;
  activeSpeaker: { speaker: string; role: string; modelUsed?: string } | null;
}

export interface RunTeamStreamParams {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  defaultModel: string;
  presetName?: string;
  sessionId?: string;
  fallbackPreset?: ApiPreset;
  engineMode: EngineMode;
  fileIntentMode: FileIntentMode;
  workshopPhase: WorkshopPhase;
  team: TeamPreset;
  history: ChatMessage[];
  files: ProjectFile[];
  bible: ProjectBibleItem[];
  userPrompt: string;
  snippet?: SelectionSnippet;
  replyTo?: ReplyQuoteRef;
  activeSkills?: SkillItem[];
  isContinueDebate?: boolean;
  customDirective?: string;
  summonedMemberId?: string;
  mentionedNames?: string[];
  debateRoundInfo?: { current: number; total: number };
  signal?: AbortSignal;
  onProgress: (progress: StreamProgressPayload) => void;
  onUsageRecord?: (record: ApiUsageRecord) => void;
}

export interface RunTeamStreamResult {
  messages: Array<{
    speaker: string;
    role: string;
    content: string;
    modelUsed?: string;
    metrics?: MessageMetrics;
    sources?: WebSourceCitation[];
  }>;
  fileOps: AIFileOperation[];
  decisions: DecisionCardData[];
  bibleUpserts: AIBibleUpsert[];
  sources?: WebSourceCitation[];
  cancelled?: boolean;
}

function stripInspectTags(text: string): string {
  return text
    .replace(/<read_range\s+[^>]*\/?>/gi, '')
    .replace(/<search_file\s+[^>]*\/?>/gi, '')
    .trim();
}

export async function runTeamStreamTurn(
  params: RunTeamStreamParams
): Promise<RunTeamStreamResult> {
  const {
    provider,
    baseUrl,
    apiKey,
    defaultModel,
    presetName = 'Primary',
    sessionId,
    fallbackPreset,
    engineMode,
    fileIntentMode,
    workshopPhase,
    team,
    history,
    files,
    bible,
    userPrompt,
    snippet,
    replyTo,
    activeSkills,
    isContinueDebate,
    customDirective,
    summonedMemberId,
    mentionedNames,
    debateRoundInfo,
    signal,
    onProgress,
    onUsageRecord,
  } = params;

  const cleanDefaultModel =
    defaultModel.replace(/^models\//, '').trim() || 'gemini-3.5-flash-lite';
  const enableGoogleSearch = Boolean(activeSkills?.some((s) => s.enableGoogleSearch));

  // MODE 0: Direct Summon a Specific Character
  if (summonedMemberId) {
    const member = team.members.find((m) => m.id === summonedMemberId);
    if (!member) {
      throw new Error('ไม่พบสมาชิกที่ต้องการเรียก');
    }
    const memberModel =
      (member.modelOverride || '').replace(/^models\//, '').trim() || cleanDefaultModel;
    const systemInstruction = buildRoundtableAgentSystemInstruction(
      team,
      member,
      true,
      fileIntentMode,
      workshopPhase,
      activeSkills
    );
    const summonDirective =
      customDirective ||
      `ผู้ใช้ (Director) กดเรียกคุณ (${member.name} — ${member.role}) ออกมาพูดแทรกโดยตรง! ให้คุณขยายความ โต้แย้ง ชี้จุดอ่อน หรือต่อยอดประเด็นล่าสุดจากมุมมองความเชี่ยวชาญของคุณอย่างเจาะลึกและเป็นโครงสร้าง Markdown เต็มรูปแบบ`;
    const built = buildSharedContextPrompt({
      history,
      files,
      bible,
      userPrompt,
      snippet,
      replyTo,
      customDirective: summonDirective,
    });

    onProgress({
      messages: [
        {
          speaker: member.name,
          role: member.role,
          content: '',
          isStreaming: true,
          modelUsed: memberModel,
        },
      ],
      activeSpeaker: { speaker: member.name, role: member.role, modelUsed: memberModel },
    });

    const streamRes = await fetchSseWithFallback({
      provider,
      baseUrl,
      apiKey,
      model: memberModel,
      presetName,
      sessionId,
      teamId: team.id,
      fallbackPreset,
      temperature: member.temperature,
      enableGoogleSearch,
      systemInstruction,
      promptText: built.promptText,
      signal,
      onUsageRecord,
      onRawText: (rawSoFar, sourcesSoFar) => {
        const parsed = parseStreamingOutput(
          rawSoFar,
          { speaker: member.name, role: member.role },
          false,
          team.members
        );
        const hasMultipleDistinct =
          parsed.messages.length > 1 &&
          new Set(parsed.messages.map((m) => m.speaker.toLowerCase())).size > 1;
        if (hasMultipleDistinct) {
          const lastMsg = parsed.messages[parsed.messages.length - 1];
          onProgress({
            messages: parsed.messages.map((m, idx) => ({
              ...m,
              content: stripInspectTags(m.content),
              modelUsed: memberModel,
              sources:
                idx === parsed.messages.length - 1 && sourcesSoFar.length > 0
                  ? sourcesSoFar
                  : undefined,
            })),
            activeSpeaker: lastMsg
              ? { speaker: lastMsg.speaker, role: lastMsg.role, modelUsed: memberModel }
              : { speaker: member.name, role: member.role, modelUsed: memberModel },
          });
        } else {
          const displayContent = stripInspectTags(
            parsed.messages.map((m) => m.content).join('\n\n')
          );
          onProgress({
            messages: [
              {
                speaker: member.name,
                role: member.role,
                content: displayContent,
                isStreaming: true,
                modelUsed: memberModel,
                sources: sourcesSoFar,
              },
            ],
            activeSpeaker: { speaker: member.name, role: member.role, modelUsed: memberModel },
          });
        }
      },
    });

    const parsedFinal = parseStreamingOutput(
      streamRes.text,
      { speaker: member.name, role: member.role },
      true,
      team.members
    );
    const hasMultipleFinal =
      parsedFinal.messages.length > 1 &&
      new Set(parsedFinal.messages.map((m) => m.speaker.toLowerCase())).size > 1;
    if (hasMultipleFinal) {
      return {
        messages: parsedFinal.messages
          .map((m, idx) => ({
            speaker: m.speaker,
            role: m.role,
            content: stripInspectTags(m.content),
            modelUsed: streamRes.modelUsed,
            metrics: idx === parsedFinal.messages.length - 1 ? streamRes.metrics : undefined,
            sources:
              idx === parsedFinal.messages.length - 1 && streamRes.sources.length > 0
                ? streamRes.sources
                : undefined,
          }))
          .filter((m) => m.content.length > 0),
        fileOps: fileIntentMode === 'chat-only' ? [] : parsedFinal.fileOps,
        decisions: parsedFinal.decisions,
        bibleUpserts: parsedFinal.bibleUpserts,
        sources: streamRes.sources,
      };
    }

    const finalText = stripInspectTags(parsedFinal.messages.map((m) => m.content).join('\n\n'));
    return {
      messages: finalText
        ? [
            {
              speaker: member.name,
              role: member.role,
              content: finalText,
              modelUsed: streamRes.modelUsed,
              metrics: streamRes.metrics,
              sources: streamRes.sources.length > 0 ? streamRes.sources : undefined,
            },
          ]
        : [],
      fileOps: fileIntentMode === 'chat-only' ? [] : parsedFinal.fileOps,
      decisions: parsedFinal.decisions,
      bibleUpserts: parsedFinal.bibleUpserts,
      sources: streamRes.sources,
    };
  }

  const activeMembers = team.members.filter((m) => !m.muted);
  if (activeMembers.length === 0) {
    throw new Error('สมาชิกทุกคนในทีมถูก Mute อยู่ กรุณาเปิดเสียงอย่างน้อย 1 คนก่อนส่งข้อความ');
  }

  const mentionedMembers =
    mentionedNames && mentionedNames.length > 0
      ? team.members.filter((m) =>
          mentionedNames.some((n) => n.toLowerCase() === m.name.toLowerCase())
        )
      : [];

  // MODE 1: XML Tag-Based Real-Time Stream (1 call, rich Markdown, 2-pass Agentic Large-File Inspect)
  if (engineMode === 'xml-stream') {
    const effectiveMentionNames = mentionedMembers.map((m) => m.name);
    const systemInstruction = buildXmlStreamSystemInstruction(
      team,
      fileIntentMode,
      workshopPhase,
      effectiveMentionNames.length > 0 ? effectiveMentionNames : undefined,
      activeSkills
    );
    const xmlSpeakerNames =
      effectiveMentionNames.length > 0
        ? effectiveMentionNames
        : activeMembers.map((m) => m.name);
    const built = buildSharedContextPrompt({
      history,
      files,
      bible,
      userPrompt,
      snippet,
      replyTo,
      isContinueDebate,
      customDirective,
      debateRoundInfo,
      xmlSpeakerReminder: xmlSpeakerNames,
    });

    const leadMember = mentionedMembers[0] || activeMembers[0];
    const fallbackSpeaker = {
      speaker: leadMember.name,
      role: leadMember.role,
    };

    let lastParsed: ParsedStreamState = {
      messages: [],
      fileOps: [],
      decisions: [],
      bibleUpserts: [],
      hasStructuredTags: false,
    };

    const runXmlPass = async (promptText: string) =>
      fetchSseWithFallback({
        provider,
        baseUrl,
        apiKey,
        model: cleanDefaultModel,
        presetName,
        sessionId,
        teamId: team.id,
        fallbackPreset,
        enableGoogleSearch,
        systemInstruction,
        promptText,
        signal,
        onUsageRecord,
        onRawText: (rawSoFar, sourcesSoFar) => {
          const parsed = parseStreamingOutput(rawSoFar, fallbackSpeaker, false, team.members);
          lastParsed = parsed;
          const lastMsg = parsed.messages[parsed.messages.length - 1];
          onProgress({
            messages: parsed.messages.map((m, idx) => ({
              ...m,
              content: stripInspectTags(m.content),
              modelUsed: cleanDefaultModel,
              sources:
                idx === parsed.messages.length - 1 && sourcesSoFar.length > 0
                  ? sourcesSoFar
                  : undefined,
            })),
            activeSpeaker: lastMsg
              ? { speaker: lastMsg.speaker, role: lastMsg.role, modelUsed: cleanDefaultModel }
              : { ...fallbackSpeaker, modelUsed: cleanDefaultModel },
          });
        },
      });

    let streamRes = await runXmlPass(built.promptText);

    // 2-Pass Agentic Large-File Read/Search Loop
    if (built.hasLargeFiles && !signal?.aborted) {
      const inspectReqs = extractAgentFileInspectRequests(streamRes.text);
      if (inspectReqs.length > 0) {
        const fulfilled = fulfillAgentFileInspectRequests(inspectReqs, files);
        if (fulfilled) {
          const pass2Built = buildSharedContextPrompt({
            history,
            files,
            bible,
            userPrompt,
            snippet,
            replyTo,
            isContinueDebate,
            customDirective,
            debateRoundInfo,
            extraInspectContext: fulfilled,
            xmlSpeakerReminder: xmlSpeakerNames,
          });
          streamRes = await runXmlPass(pass2Built.promptText);
        }
      }
    }

    const finalParsed = parseStreamingOutput(
      streamRes.text,
      fallbackSpeaker,
      true,
      team.members,
      activeMembers.length >= 2 && mentionedMembers.length !== 1
    );
    const messages = finalParsed.messages.length > 0 ? finalParsed.messages : lastParsed.messages;

    return {
      messages: messages
        .map((m, idx) => ({
          speaker: m.speaker,
          role: m.role,
          content: stripInspectTags(m.content),
          modelUsed: streamRes.modelUsed,
          metrics: idx === messages.length - 1 ? streamRes.metrics : undefined,
          sources:
            idx === messages.length - 1 && streamRes.sources.length > 0
              ? streamRes.sources
              : undefined,
        }))
        .filter((m) => m.content.length > 0),
      fileOps: fileIntentMode === 'chat-only' ? [] : finalParsed.fileOps,
      decisions: finalParsed.decisions,
      bibleUpserts: finalParsed.bibleUpserts,
      sources: streamRes.sources,
    };
  }

  // MODE 2: Deep Roundtable (Sequential Per-Agent Calls)
  const speakersToRun = mentionedMembers.length > 0 ? mentionedMembers : activeMembers;
  const accumulatedMessages: Array<{
    speaker: string;
    role: string;
    content: string;
    modelUsed: string;
    metrics?: MessageMetrics;
    sources?: WebSourceCitation[];
  }> = [];
  let collectedFileOps: AIFileOperation[] = [];
  let collectedDecisions: DecisionCardData[] = [];
  let collectedBibleUpserts: AIBibleUpsert[] = [];
  const allSources: WebSourceCitation[] = [];

  for (let i = 0; i < speakersToRun.length; i++) {
    if (signal?.aborted) break;
    const member = speakersToRun[i];
    const isLast = i === speakersToRun.length - 1;
    const memberModel =
      (member.modelOverride || '').replace(/^models\//, '').trim() || cleanDefaultModel;

    const systemInstruction = buildRoundtableAgentSystemInstruction(
      team,
      member,
      isLast,
      fileIntentMode,
      workshopPhase,
      activeSkills
    );
    const built = buildSharedContextPrompt({
      history,
      files,
      bible,
      userPrompt,
      snippet,
      replyTo,
      isContinueDebate,
      customDirective,
      debateRoundInfo,
      sameTurnMessages: accumulatedMessages,
    });

    onProgress({
      messages: [
        ...accumulatedMessages.map((m) => ({ ...m, isStreaming: false })),
        {
          speaker: member.name,
          role: member.role,
          content: '',
          isStreaming: true,
          modelUsed: memberModel,
        },
      ],
      activeSpeaker: { speaker: member.name, role: member.role, modelUsed: memberModel },
    });

    let streamRes: SseStreamResult;
    try {
      streamRes = await fetchSseWithFallback({
        provider,
        baseUrl,
        apiKey,
        model: memberModel,
        presetName,
        sessionId,
        teamId: team.id,
        fallbackPreset,
        temperature: member.temperature,
        enableGoogleSearch,
        systemInstruction,
        promptText: built.promptText,
        signal,
        onUsageRecord,
        onRawText: (rawSoFar, sourcesSoFar) => {
          const parsed = parseStreamingOutput(
            rawSoFar,
            { speaker: member.name, role: member.role },
            false,
            team.members
          );
          const displayContent = stripInspectTags(parsed.messages.map((m) => m.content).join('\n\n'));
          onProgress({
            messages: [
              ...accumulatedMessages.map((m) => ({ ...m, isStreaming: false })),
              {
                speaker: member.name,
                role: member.role,
                content: displayContent,
                isStreaming: true,
                modelUsed: memberModel,
                sources: sourcesSoFar,
              },
            ],
            activeSpeaker: {
              speaker: member.name,
              role: member.role,
              modelUsed: memberModel,
            },
          });
        },
      });
    } catch (err) {
      if (signal?.aborted && accumulatedMessages.length > 0) {
        return {
          messages: accumulatedMessages,
          fileOps: fileIntentMode === 'chat-only' ? [] : collectedFileOps,
          decisions: collectedDecisions,
          bibleUpserts: collectedBibleUpserts,
          sources: allSources,
          cancelled: true,
        };
      }
      throw err;
    }

    const parsedFinal = parseStreamingOutput(
      streamRes.text,
      { speaker: member.name, role: member.role },
      true,
      team.members
    );
    const hasMultipleFinal =
      parsedFinal.messages.length > 1 &&
      new Set(parsedFinal.messages.map((m) => m.speaker.toLowerCase())).size > 1;
    if (streamRes.sources.length > 0) {
      allSources.push(...streamRes.sources);
    }
    if (hasMultipleFinal) {
      parsedFinal.messages.forEach((m, idx) => {
        const cleaned = stripInspectTags(m.content);
        if (cleaned) {
          accumulatedMessages.push({
            speaker: m.speaker,
            role: m.role,
            content: cleaned,
            modelUsed: streamRes.modelUsed,
            metrics: idx === parsedFinal.messages.length - 1 ? streamRes.metrics : undefined,
            sources:
              idx === parsedFinal.messages.length - 1 && streamRes.sources.length > 0
                ? streamRes.sources
                : undefined,
          });
        }
      });
    } else {
      const finalText = stripInspectTags(parsedFinal.messages.map((m) => m.content).join('\n\n'));
      if (finalText) {
        accumulatedMessages.push({
          speaker: member.name,
          role: member.role,
          content: finalText,
          modelUsed: streamRes.modelUsed,
          metrics: streamRes.metrics,
          sources: streamRes.sources.length > 0 ? streamRes.sources : undefined,
        });
      }
    }
    if (parsedFinal.fileOps.length > 0 && fileIntentMode !== 'chat-only') {
      collectedFileOps = [...collectedFileOps, ...parsedFinal.fileOps];
    }
    if (parsedFinal.decisions.length > 0) {
      collectedDecisions = [...collectedDecisions, ...parsedFinal.decisions];
    }
    if (parsedFinal.bibleUpserts.length > 0) {
      collectedBibleUpserts = [...collectedBibleUpserts, ...parsedFinal.bibleUpserts];
    }

    onProgress({
      messages: accumulatedMessages.map((m) => ({ ...m, isStreaming: false })),
      activeSpeaker: null,
    });
  }

  return {
    messages: accumulatedMessages,
    fileOps: fileIntentMode === 'chat-only' ? [] : collectedFileOps,
    decisions: collectedDecisions,
    bibleUpserts: collectedBibleUpserts,
    sources: allSources,
  };
}

export async function generateMeetingMinutes(params: {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
  presetName?: string;
  teamName: string;
  sessionTitle: string;
  messages: ChatMessage[];
  onUsageRecord?: (record: ApiUsageRecord) => void;
}): Promise<MeetingMinutesData> {
  const startMs = performance.now();
  const cleanModel = params.model.replace(/^models\//, '').trim() || 'gemini-3.5-flash-lite';
  const transcript = params.messages
    .filter((m) => m.senderType !== 'system' && !m.isError)
    .slice(-45)
    .map((m) => `[${m.speaker}${m.role ? ` (${m.role})` : ''}]: ${m.content.slice(0, 1800)}`)
    .join('\n\n---\n\n');

  const systemInstruction = `คุณคือ Executive Producer & Technical Scribe ผู้เชี่ยวชาญในการสรุปรายงานการประชุม (Meeting Minutes) จากวงสนทนา Multi-Agent
จงตอบกลับเป็น JSON Object ที่ถูกต้องเท่านั้น (ห้ามมีข้อความอื่นนอกเหนือจาก JSON) ตามโครงสร้างนี้:
{
  "overview": "สรุปภาพรวมการประชุม 2-3 ประโยคภาษาไทย",
  "consensus": [{ "title": "หัวข้อข้อตกลง", "detail": "รายละเอียดที่ทีมเห็นพ้องกัน" }],
  "disagreements": [{ "title": "ประเด็นที่ยังถกเถียง", "detail": "มุมมองที่ยังต่างกันและต้องตัดสินใจ" }],
  "risks": [{ "title": "ความเสี่ยง/ช่องโหว่", "detail": "ผลกระทบและแนวทางรับมือ" }],
  "actionItems": [{ "title": "สิ่งที่ต้องทำต่อ", "detail": "ขอบเขตงานชัดเจน", "owner": "ชื่อสมาชิกหรือ Director" }]
}`;

  const promptText = `ทีม: ${params.teamName}\nหัวข้อแชท: ${params.sessionTitle}\n\n=== บันทึกบทสนทนา ===\n${transcript}`;

  const response = await fetch('/api/gemini/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: params.provider,
      baseUrl: params.baseUrl.trim(),
      apiKey: params.apiKey.trim(),
      model: cleanModel,
      systemInstruction,
      promptText,
    }),
  });

  const data = await response.json().catch(() => ({}));
  const latencyMs = Math.round(performance.now() - startMs);

  const returnedText =
    typeof data?.text === 'string' && data.text.trim()
      ? data.text
      : typeof data?.rawText === 'string' && data.rawText.trim()
      ? data.rawText
      : '';

  if (!response.ok || !returnedText) {
    params.onUsageRecord?.({
      id: `usage-${Date.now()}-min`,
      timestamp: Date.now(),
      presetName: params.presetName || 'Primary',
      provider: params.provider,
      model: cleanModel,
      latencyMs,
      estInputTokens: estimateTokens(systemInstruction + promptText),
      estOutputTokens: 0,
      status: 'error',
    });
    throw new Error(data?.error || `ไม่สามารถสรุป Meeting Minutes ได้ (HTTP ${response.status})`);
  }

  const rawText: string = returnedText;
  params.onUsageRecord?.({
    id: `usage-${Date.now()}-min`,
    timestamp: Date.now(),
    presetName: params.presetName || 'Primary',
    provider: params.provider,
    model: cleanModel,
    latencyMs,
    estInputTokens: estimateTokens(systemInstruction + promptText),
    estOutputTokens: estimateTokens(rawText),
    status: 'ok',
  });

  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const jsonStart = cleaned.indexOf('{');
  const jsonEnd = cleaned.lastIndexOf('}');
  const jsonCandidate =
    jsonStart >= 0 && jsonEnd > jsonStart ? cleaned.slice(jsonStart, jsonEnd + 1) : cleaned;

  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(jsonCandidate) as Record<string, unknown>;
  } catch {
    // Graceful fallback if model returned plain prose instead of strict JSON
    parsed = {
      overview: cleaned.slice(0, 600),
      consensus: [],
      disagreements: [],
      risks: [],
      actionItems: [],
    };
  }

  const normalizeItems = (arr: unknown) =>
    Array.isArray(arr)
      ? arr
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const obj = item as Record<string, unknown>;
            return {
              title: String(obj.title || 'ประเด็นสำคัญ').trim(),
              detail: String(obj.detail || '').trim(),
              owner: obj.owner ? String(obj.owner).trim() : undefined,
            };
          })
          .filter((x): x is { title: string; detail: string; owner: string | undefined } =>
            Boolean(x && (x.title || x.detail))
          )
      : [];

  return {
    id: `minutes-${Date.now()}`,
    createdAt: Date.now(),
    sessionTitle: params.sessionTitle,
    teamName: params.teamName,
    overview: String(parsed?.overview || 'สรุปประเด็นสำคัญจากการสนทนาของทีม'),
    consensus: normalizeItems(parsed?.consensus),
    disagreements: normalizeItems(parsed?.disagreements),
    risks: normalizeItems(parsed?.risks),
    actionItems: normalizeItems(parsed?.actionItems),
  };
}
