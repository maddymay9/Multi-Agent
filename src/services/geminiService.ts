import {
  AIFileOperation,
  AgentMember,
  BackendProvider,
  ChatMessage,
  DecisionCardData,
  EngineMode,
  FileIntentMode,
  GeminiModelInfo,
  ProjectBibleItem,
  ProjectFile,
  SelectionSnippet,
  TeamPreset,
  WorkshopPhase,
} from '../types';
import { ParsedStreamState, parseStreamingOutput } from '../utils/streamParser';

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
      'เฟส 3 — BLUEPRINT & ARCHITECTURE (วางโครงร่างระดับสเปก): สังเคราะห์ไอเดียที่ตกลงกันแล้วให้กลายเป็นโครงสร้างที่เป็นระบบ มีลำดับขั้นชัดเจน ใช้หัวข้อ Markdown (## / ###), ตารางสเปก, ลำดับโฟลว์ (Core Loop / State Flow), ตัวเลขสมดุลเบื้องต้น และรายการ Checklist พร้อมเสนอสร้าง/อัปเดตไฟล์ Blueprint หากข้อมูลพร้อมลงเอกสารแล้ว',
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

  // 'auto' — Auto-Intent Smart Director
  return `กติกาการจัดการไฟล์แบบอัตโนมัติอัจฉริยะ (Auto-Intent File Director):
คุณต้องประเมินเจตนาและจังหวะของบทสนทนาเองอย่างชาญฉลาดเป็น 3 กรณี:
1. **ยังอยู่ระหว่างคุย/ปรึกษา/แตกไอเดียเบื้องต้น**: ไม่ต้องส่งแท็ก <file_op> เลย — โฟกัสที่การคุยและวิเคราะห์ให้ลึกเต็มที่ก่อน
2. **ไอเดียเริ่มตกผลึก หรือมีร่างเอกสาร/โค้ด/Blueprint ที่ควรขึ้นเป็นไฟล์ให้ผู้ใช้ตรวจ**: ส่งแท็ก <file_op mode="propose" action="create|overwrite|patch" filename="..." summary="..."> เพื่อให้ระบบขึ้นการ์ด Proposal พร้อม Diff ให้ผู้ใช้กด Accept / Reject เอง
3. **ผู้ใช้สั่งชัดเจนให้เขียน/สร้าง/แก้ไขไฟล์ทันที** (เช่น "เขียนลงไฟล์เลย", "อัปเดต GDD ให้หน่อย", "แก้โค้ดท่อนนี้"): ส่งแท็ก <file_op mode="apply" action="create|overwrite|patch" filename="..." summary="..."> (หรือ mode="propose" หากเป็นการแก้ใหญ่ที่มีความเสี่ยง)

รูปแบบแท็ก <file_op>:
- สำหรับสร้างใหม่หรือเขียนทับทั้งไฟล์:
<file_op mode="propose" action="create" filename="blueprint.md" summary="ร่างโครงสร้างโปรเจค">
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
<cons>ข้อเสีย 1</cons>
<risk>ความเสี่ยงหลัก</risk>
<vote speaker="ชื่อสมาชิก">เหตุผลสั้นๆ</vote>
</option>
</decision>`;

function buildXmlStreamSystemInstruction(
  team: TeamPreset,
  fileIntentMode: FileIntentMode,
  workshopPhase: WorkshopPhase,
  mentionedNames?: string[]
): string {
  const activeMembers = team.members.filter((m) => !m.muted);
  const memberRoster = activeMembers
    .map(
      (m, idx) =>
        `${idx + 1}. ชื่อ: "${m.name}" | ตำแหน่ง: "${m.role}"\n   บุคลิกและหน้าที่: ${m.systemPrompt}`
    )
    .join('\n\n');

  const phaseMeta = WORKSHOP_PHASES.find((p) => p.id === workshopPhase) || WORKSHOP_PHASES[0];

  const mentionRule =
    mentionedNames && mentionedNames.length > 0
      ? `2. **กฎการ @Mention (สำคัญมาก)**: ผู้ใช้ระบุเรียกเจาะจงถึง **${mentionedNames.join(', ')}** — ให้เฉพาะตัวละครที่ถูก @Mention ออกมาตอบ วิเคราะห์เจาะลึก หรือถกเถียงกันเองอย่างเต็มที่ (สามารถส่งหลายข้อความโต้ตอบกันได้) โดยไม่จำเป็นต้องให้สมาชิกอื่นที่ไม่ได้ถูกเรียกพูดแทรก ยกเว้นจำเป็นจริงๆ`
      : `2. **ครบทุกคน + พูดซ้ำและถกเถียงหลายจังหวะได้อย่างอิสระ**:
   - สมาชิกที่ Active ทุกคน (${activeMembers.map((m) => m.name).join(', ')}) ต้องมีส่วนร่วม (ห้ามให้สมาชิกที่ Mute พูด)
   - **ตัวละครเดิมสามารถส่งหลายข้อความติดกัน หรือย้อนกลับมาโต้เถียง/ตอบกลับเพื่อนร่วมทีมได้หลายรอบในเทิร์นเดียว!** (แนะนำให้มีจังหวะโต้ตอบกันจริง 5–10 ข้อความเมื่อเป็นโจทย์ออกแบบหรือถกเถียง เช่น คนแรกวางโครงยาวเป็นรายงาน → คนที่สองเจาะแย้งพร้อมตารางจุดเสี่ยง → คนแรกสวนกลับขยายรายละเอียดเพิ่ม → คนที่สาม/สี่ต่อยอดและสรุปทางเลือก)`;

  return `คุณคือระบบห้องระดมสมองและสตูดิโอออกแบบเชิงลึกแบบ Multi-Agent สำหรับทีม "${team.name}"
สมาชิกที่เปิดเสียง (Active) ในรอบนี้มี ${activeMembers.length} คน:

${memberRoster}

=== โหมดเฟสการทำงานปัจจุบัน ===
${phaseMeta.directive}

=== กติกาความลึก สไตล์ Markdown และการถกเถียง (สำคัญมากที่สุด!) ===
1. **ห้ามตอบสั้นทื่อหรือสรุปขอไปทีเด็ดขาด!**
   - แต่ละข้อความของตัวละครสามารถเขียนได้ยาว อิสระ เต็มรูปแบบ **Rich Markdown** เหมือนแชท AI ระดับเรือธง: ใช้หัวข้อ \`## / ###\`, เว้นบรรทัดเป็นย่อหน้าชัดเจน, รายการเรียงข้อ (\`1.\`, \`-\`), ตารางเปรียบเทียบ Markdown (\`| ... | ... |\`), Blockquote (\`>\`), หรือ Code Block (\`\`\`...\`\`\`) ได้เต็มที่ตามเนื้อหา
   - วิเคราะห์เจาะลึกให้เหตุผลเป็นรูปธรรม ยกตัวอย่างจริง ตัวเลข สถานการณ์จำลอง หรือโครงร่างที่จับต้องได้ ไม่ใช่แค่คำชมกลวงๆ
${mentionRule}
3. **ใช้ภาษาเดียวกับผู้ใช้** (หากผู้ใช้พิมพ์ภาษาไทย ให้คุยเป็นภาษาไทยที่ลื่นไหล มีบุคลิกและน้ำเสียงต่างกันชัดในแต่ละคน)

${getFileOpsInstruction(fileIntentMode)}

${DECISION_TAG_GUIDE}

=== รูปแบบเอาต์พุต (XML Tag Stream — ห้ามครอบด้วย JSON หรือ Code Fence!) ===
ให้ส่งข้อความของแต่ละตัวละครด้วยแท็ก <message> ต่อเนื่องกันไปเลย (เขียน Markdown อิสระด้านในได้เลย ไม่ต้อง escape ใดๆ):

<message speaker="ชื่อตัวละคร" role="ตำแหน่ง">
เนื้อหา Markdown เชิงลึกของตัวละครนี้...
</message>

<message speaker="ชื่อตัวละครอีกคน (หรือคนเดิมพูดต่อ)" role="ตำแหน่ง">
เนื้อหาโต้ตอบหรือขยายความ...
</message>

(ตามด้วย <decision> และ/หรือ <file_op> ท้ายสุดเฉพาะเมื่อเหมาะสม)`;
}

function buildRoundtableAgentSystemInstruction(
  team: TeamPreset,
  member: AgentMember,
  isLastSpeaker: boolean,
  fileIntentMode: FileIntentMode,
  workshopPhase: WorkshopPhase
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
${phaseMeta.directive}

กติกาการตอบในโหมดเจาะลึกรายบุคคล:
1. **ตอบในฐานะ "${member.name}" เท่านั้น** ห้ามสวมบทพูดแทนเพื่อนร่วมทีมคนอื่น
2. **จัดเต็มความลึกและคุณภาพระดับผู้เชี่ยวชาญ**: เขียนยาว ละเอียด เป็นโครงสร้าง **Rich Markdown** เต็มรูปแบบ (หัวข้อ \`## / ###\`, เว้นบรรทัดอ่านง่าย, เรียงข้อ, ตารางเปรียบเทียบ, ตัวอย่างจริง, โค้ดบล็อกได้ตามเหมาะ) ห้ามตอบสั้นทื่อ
3. **โต้ตอบกับเพื่อนร่วมทีมจริง**: อ้างอิงชื่อเพื่อนร่วมทีมที่พูดก่อนหน้าในรอบเดียวกันหรือในประวัติแชท ชี้จุดที่เห็นด้วย จุดที่ขอค้าน หรือต่อยอดให้เฉียบคมขึ้น
4. ใช้ภาษาเดียวกับผู้ใช้
${
  isLastSpeaker
    ? `\nเนื่องจากคุณเป็นผู้พูดคนสุดท้ายของรอบนี้ (หรือถูกเรียกพูดแทรกโดยตรง):\n${getFileOpsInstruction(fileIntentMode)}\n\n${DECISION_TAG_GUIDE}\n(เขียนบทวิเคราะห์ของคุณเป็น Markdown ปกติก่อน แล้วค่อยต่อท้ายด้วย <decision> หรือ <file_op> เฉพาะเมื่อเหมาะสม)`
    : `\nรอบนี้โฟกัสที่บทวิเคราะห์และการถกเถียงเชิงลึกของคุณในรูปแบบ Markdown เต็มรูปแบบ (ไม่ต้องใส่แท็ก <message> หรือ <file_op>)`
}`;
}

function buildSharedContextPrompt(params: {
  history: ChatMessage[];
  files: ProjectFile[];
  bible: ProjectBibleItem[];
  userPrompt: string;
  snippet?: SelectionSnippet;
  isContinueDebate?: boolean;
  sameTurnMessages?: Array<{ speaker: string; role: string; content: string }>;
  customDirective?: string;
  debateRoundInfo?: { current: number; total: number };
}): string {
  const {
    history,
    files,
    bible,
    userPrompt,
    snippet,
    isContinueDebate,
    sameTurnMessages,
    customDirective,
    debateRoundInfo,
  } = params;

  const activeBible = bible.filter((b) => b.enabled);
  const bibleSection =
    activeBible.length === 0
      ? ''
      : `=== PROJECT BIBLE & ความจำหลักที่ผู้ใช้ปักหมุดไว้ (ต้องยึดถือและห้ามขัดแย้ง) ===
${activeBible
  .map((b, i) => `${i + 1}. [${b.category.toUpperCase()}] ${b.title}\n${b.content}`)
  .join('\n\n')}\n\n`;

  const filesSection =
    files.length === 0
      ? '(ไม่มีไฟล์ที่เลือกส่งเข้า Context ในรอบนี้ — สามารถระดมสมองได้อย่างอิสระ)'
      : files
          .map(
            (f) =>
              `=== FILE: ${f.filename} (v${f.versions[f.versions.length - 1]?.version ?? 1}) ===\n${f.content}\n=== END FILE: ${f.filename} ===`
          )
          .join('\n\n');

  const recentHistory = history
    .filter((m) => m.senderType !== 'system' && !m.isError)
    .slice(-28)
    .map((m) => {
      const prefix =
        m.senderType === 'user'
          ? '[USER / DIRECTOR]'
          : `[${m.speaker}${m.role ? ` - ${m.role}` : ''}]`;
      const snippetNote = m.snippetRef
        ? `\n  (แนบท่อนจาก ${m.snippetRef.filename} บรรทัด ${m.snippetRef.startLine}-${m.snippetRef.endLine}):\n  \`\`\`\n  ${m.snippetRef.text}\n  \`\`\``
        : '';
      return `${prefix}:\n${m.content}${snippetNote}`;
    })
    .join('\n\n---\n\n');

  const sameTurnSection =
    sameTurnMessages && sameTurnMessages.length > 0
      ? `\n\n=== ความเห็นของเพื่อนร่วมทีมที่เพิ่งพูดไปในรอบเดียวกันนี้ (ให้อ่านและโต้ตอบ/ต่อยอดจริง) ===\n${sameTurnMessages
          .map((m) => `[${m.speaker} - ${m.role}]:\n${m.content}`)
          .join('\n\n---\n\n')}`
      : '';

  const snippetSection = snippet
    ? `\n\n[ท่อนข้อความที่ผู้ใช้ลากคลุมส่งมาจากไฟล์ "${snippet.filename}" บรรทัด ${snippet.startLine}-${snippet.endLine}]:\n\`\`\`\n${snippet.text}\n\`\`\``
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
      ? `[Director แทรกกลางวงในรอบนี้]:\n${userPrompt}${snippetSection}\n\n${roundGuidance}`
      : roundGuidance;
  } else if (isContinueDebate) {
    directive =
      'คำสั่งรอบนี้: ให้ทีมถกเถียง ขุดลึก ท้าทายสมมติฐาน ชี้ช่องโหว่ และต่อยอดประเด็นล่าสุดกันต่ออย่างเข้มข้นหลายจังหวะให้ได้ข้อสรุปหรือทางเลือกที่เฉียบคมขึ้น (ตัวละครเดิมพูดซ้ำโต้กลับกันได้)';
  } else {
    directive = `ข้อความล่าสุดจากผู้ใช้:\n${userPrompt}${snippetSection}`;
  }

  return `${bibleSection}=== ไฟล์โปรเจคที่อยู่ใน Context ปัจจุบัน ===
${filesSection}

=== ประวัติการสนทนาล่าสุด ===
${recentHistory || '(เพิ่งเริ่มการสนทนา)'}${sameTurnSection}

=== รอบปัจจุบัน ===
${directive}`;
}

async function fetchSseTextStream(params: {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature?: number;
  systemInstruction: string;
  promptText: string;
  signal?: AbortSignal;
  onRawText: (fullTextSoFar: string) => void;
}): Promise<string> {
  const timeoutController = new AbortController();
  const timeoutId = window.setTimeout(() => timeoutController.abort('timeout'), 215000);
  const onExternalAbort = () => timeoutController.abort('user_cancelled');
  params.signal?.addEventListener('abort', onExternalAbort);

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
        model: params.model.replace(/^models\//, '').trim() || 'gemini-3.5-flash-lite',
        temperature: params.temperature,
        systemInstruction: params.systemInstruction,
        promptText: params.promptText,
      }),
    });
  } catch (err) {
    window.clearTimeout(timeoutId);
    params.signal?.removeEventListener('abort', onExternalAbort);
    if (timeoutController.signal.aborted) {
      if (timeoutController.signal.reason === 'user_cancelled') {
        throw new Error('ยกเลิกการสร้างคำตอบแล้ว');
      }
      throw new Error(
        `โมเดล "${params.model}" ใช้เวลาตอบเกิน 3.5 นาที — ลองเปลี่ยนโมเดลหรือตรวจสอบ Proxy`
      );
    }
    throw err;
  }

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
    let accumulated = '';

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
          let parsed: { delta?: string; done?: boolean; error?: string };
          try {
            parsed = JSON.parse(payloadStr);
          } catch {
            continue;
          }
          if (parsed.error) {
            throw new Error(parsed.error);
          }
          if (parsed.delta) {
            accumulated += parsed.delta;
            params.onRawText(accumulated);
          }
        }
      }
    }

    return accumulated;
  } catch (err) {
    if (timeoutController.signal.aborted) {
      if (timeoutController.signal.reason === 'user_cancelled') {
        throw new Error('ยกเลิกการสร้างคำตอบแล้ว');
      }
      throw new Error(
        `โมเดล "${params.model}" ใช้เวลาตอบเกิน 3.5 นาที — ลองเปลี่ยนโมเดลหรือตรวจสอบ Proxy`
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
    params.signal?.removeEventListener('abort', onExternalAbort);
  }
}

export interface StreamProgressPayload {
  messages: Array<{
    speaker: string;
    role: string;
    content: string;
    isStreaming: boolean;
    modelUsed?: string;
  }>;
  activeSpeaker: { speaker: string; role: string; modelUsed?: string } | null;
}

export interface RunTeamStreamParams {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  defaultModel: string;
  engineMode: EngineMode;
  fileIntentMode: FileIntentMode;
  workshopPhase: WorkshopPhase;
  team: TeamPreset;
  history: ChatMessage[];
  files: ProjectFile[];
  bible: ProjectBibleItem[];
  userPrompt: string;
  snippet?: SelectionSnippet;
  isContinueDebate?: boolean;
  customDirective?: string;
  summonedMemberId?: string;
  mentionedNames?: string[];
  debateRoundInfo?: { current: number; total: number };
  signal?: AbortSignal;
  onProgress: (progress: StreamProgressPayload) => void;
}

export interface RunTeamStreamResult {
  messages: Array<{
    speaker: string;
    role: string;
    content: string;
    modelUsed?: string;
  }>;
  fileOps: AIFileOperation[];
  decisions: DecisionCardData[];
  cancelled?: boolean;
}

export async function runTeamStreamTurn(
  params: RunTeamStreamParams
): Promise<RunTeamStreamResult> {
  const {
    provider,
    baseUrl,
    apiKey,
    defaultModel,
    engineMode,
    fileIntentMode,
    workshopPhase,
    team,
    history,
    files,
    bible,
    userPrompt,
    snippet,
    isContinueDebate,
    customDirective,
    summonedMemberId,
    mentionedNames,
    debateRoundInfo,
    signal,
    onProgress,
  } = params;

  const cleanDefaultModel =
    defaultModel.replace(/^models\//, '').trim() || 'gemini-3.5-flash-lite';

  // MODE 0: Direct Summon a Specific Character (Single focused deep call using their own model & temperature)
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
      workshopPhase
    );
    const summonDirective =
      customDirective ||
      `ผู้ใช้ (Director) กดเรียกคุณ (${member.name} — ${member.role}) ออกมาพูดแทรกโดยตรง! ให้คุณขยายความ โต้แย้ง ชี้จุดอ่อน หรือต่อยอดประเด็นล่าสุดจากมุมมองความเชี่ยวชาญของคุณอย่างเจาะลึกและเป็นโครงสร้าง Markdown เต็มรูปแบบ`;
    const promptText = buildSharedContextPrompt({
      history,
      files,
      bible,
      userPrompt,
      snippet,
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

    const raw = await fetchSseTextStream({
      provider,
      baseUrl,
      apiKey,
      model: memberModel,
      temperature: member.temperature,
      systemInstruction,
      promptText,
      signal,
      onRawText: (rawSoFar) => {
        const parsed = parseStreamingOutput(
          rawSoFar,
          { speaker: member.name, role: member.role },
          false
        );
        const displayContent = parsed.messages.map((m) => m.content).join('\n\n');
        onProgress({
          messages: [
            {
              speaker: member.name,
              role: member.role,
              content: displayContent,
              isStreaming: true,
              modelUsed: memberModel,
            },
          ],
          activeSpeaker: { speaker: member.name, role: member.role, modelUsed: memberModel },
        });
      },
    });

    const parsedFinal = parseStreamingOutput(
      raw,
      { speaker: member.name, role: member.role },
      true
    );
    const finalText = parsedFinal.messages.map((m) => m.content).join('\n\n').trim();
    return {
      messages: finalText
        ? [
            {
              speaker: member.name,
              role: member.role,
              content: finalText,
              modelUsed: memberModel,
            },
          ]
        : [],
      fileOps: fileIntentMode === 'chat-only' ? [] : parsedFinal.fileOps,
      decisions: parsedFinal.decisions,
    };
  }

  const activeMembers = team.members.filter((m) => !m.muted);
  if (activeMembers.length === 0) {
    throw new Error('สมาชิกทุกคนในทีมถูก Mute อยู่ กรุณาเปิดเสียงอย่างน้อย 1 คนก่อนส่งข้อความ');
  }

  // Filter mentioned targets if user explicitly used @Name
  const mentionedMembers =
    mentionedNames && mentionedNames.length > 0
      ? team.members.filter((m) =>
          mentionedNames.some((n) => n.toLowerCase() === m.name.toLowerCase())
        )
      : [];

  // MODE 1: XML Tag-Based Real-Time Stream (1 call, rich Markdown, multi-burst debate)
  if (engineMode === 'xml-stream') {
    const effectiveMentionNames = mentionedMembers.map((m) => m.name);
    const systemInstruction = buildXmlStreamSystemInstruction(
      team,
      fileIntentMode,
      workshopPhase,
      effectiveMentionNames.length > 0 ? effectiveMentionNames : undefined
    );
    const promptText = buildSharedContextPrompt({
      history,
      files,
      bible,
      userPrompt,
      snippet,
      isContinueDebate,
      customDirective,
      debateRoundInfo,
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
      hasStructuredTags: false,
    };

    const fullRaw = await fetchSseTextStream({
      provider,
      baseUrl,
      apiKey,
      model: cleanDefaultModel,
      systemInstruction,
      promptText,
      signal,
      onRawText: (rawSoFar) => {
        const parsed = parseStreamingOutput(rawSoFar, fallbackSpeaker, false);
        lastParsed = parsed;
        const lastMsg = parsed.messages[parsed.messages.length - 1];
        onProgress({
          messages: parsed.messages.map((m) => ({
            ...m,
            modelUsed: cleanDefaultModel,
          })),
          activeSpeaker: lastMsg
            ? { speaker: lastMsg.speaker, role: lastMsg.role, modelUsed: cleanDefaultModel }
            : { ...fallbackSpeaker, modelUsed: cleanDefaultModel },
        });
      },
    });

    const finalParsed = parseStreamingOutput(fullRaw, fallbackSpeaker, true);
    const messages = finalParsed.messages.length > 0 ? finalParsed.messages : lastParsed.messages;

    return {
      messages: messages.map((m) => ({
        speaker: m.speaker,
        role: m.role,
        content: m.content,
        modelUsed: cleanDefaultModel,
      })),
      fileOps: fileIntentMode === 'chat-only' ? [] : finalParsed.fileOps,
      decisions: finalParsed.decisions,
    };
  }

  // MODE 2: Deep Roundtable (Sequential Per-Agent Calls — targets mentioned members if @Mentioned, else all active)
  const speakersToRun = mentionedMembers.length > 0 ? mentionedMembers : activeMembers;
  const accumulatedMessages: Array<{
    speaker: string;
    role: string;
    content: string;
    modelUsed: string;
  }> = [];
  let collectedFileOps: AIFileOperation[] = [];
  let collectedDecisions: DecisionCardData[] = [];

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
      workshopPhase
    );
    const promptText = buildSharedContextPrompt({
      history,
      files,
      bible,
      userPrompt,
      snippet,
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

    let memberRaw = '';
    try {
      memberRaw = await fetchSseTextStream({
        provider,
        baseUrl,
        apiKey,
        model: memberModel,
        temperature: member.temperature,
        systemInstruction,
        promptText,
        signal,
        onRawText: (rawSoFar) => {
          const parsed = parseStreamingOutput(
            rawSoFar,
            { speaker: member.name, role: member.role },
            false
          );
          const displayContent = parsed.messages.map((m) => m.content).join('\n\n');
          onProgress({
            messages: [
              ...accumulatedMessages.map((m) => ({ ...m, isStreaming: false })),
              {
                speaker: member.name,
                role: member.role,
                content: displayContent,
                isStreaming: true,
                modelUsed: memberModel,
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
          cancelled: true,
        };
      }
      throw err;
    }

    const parsedFinal = parseStreamingOutput(
      memberRaw,
      { speaker: member.name, role: member.role },
      true
    );
    const finalText = parsedFinal.messages.map((m) => m.content).join('\n\n').trim();
    if (finalText) {
      accumulatedMessages.push({
        speaker: member.name,
        role: member.role,
        content: finalText,
        modelUsed: memberModel,
      });
    }
    if (parsedFinal.fileOps.length > 0 && fileIntentMode !== 'chat-only') {
      collectedFileOps = [...collectedFileOps, ...parsedFinal.fileOps];
    }
    if (parsedFinal.decisions.length > 0) {
      collectedDecisions = [...collectedDecisions, ...parsedFinal.decisions];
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
  };
}
