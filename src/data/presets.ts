import React from 'react';
import { AgentColor, ChatSession, ProjectFile, TeamPreset, TeamWorkspace } from '../types';

export interface PresetColorPalette {
  id: Exclude<AgentColor, `#${string}`>;
  label: string;
  hex: string;
}

export const PRESET_AGENT_COLORS: PresetColorPalette[] = [
  { id: 'sky', label: 'Sky', hex: '#38BDF8' },
  { id: 'blue', label: 'Blue', hex: '#60A5FA' },
  { id: 'indigo', label: 'Indigo', hex: '#818CF8' },
  { id: 'violet', label: 'Violet', hex: '#A78BFA' },
  { id: 'purple', label: 'Purple', hex: '#C084FC' },
  { id: 'fuchsia', label: 'Fuchsia', hex: '#E879F9' },
  { id: 'pink', label: 'Pink', hex: '#F472B6' },
  { id: 'rose', label: 'Rose', hex: '#FB7185' },
  { id: 'red', label: 'Red', hex: '#F87171' },
  { id: 'orange', label: 'Orange', hex: '#FB923C' },
  { id: 'amber', label: 'Amber', hex: '#FBBF24' },
  { id: 'yellow', label: 'Yellow', hex: '#FACC15' },
  { id: 'lime', label: 'Lime', hex: '#A3E635' },
  { id: 'emerald', label: 'Emerald', hex: '#34D399' },
  { id: 'teal', label: 'Teal', hex: '#2DD4BF' },
  { id: 'cyan', label: 'Cyan', hex: '#22D3EE' },
];

const PRESET_HEX_MAP: Record<string, string> = Object.fromEntries(
  PRESET_AGENT_COLORS.map((c) => [c.id, c.hex])
);

export function resolveAgentHex(color?: AgentColor | string): string {
  if (!color) return '#38BDF8';
  if (color.startsWith('#') && /^#[0-9a-fA-F]{6}$/.test(color)) {
    return color;
  }
  return PRESET_HEX_MAP[color] || '#38BDF8';
}

export function getAgentColorInlineStyles(color?: AgentColor | string): {
  hex: string;
  avatarStyle: React.CSSProperties;
  nameStyle: React.CSSProperties;
  dotStyle: React.CSSProperties;
} {
  const hex = resolveAgentHex(color);
  return {
    hex,
    avatarStyle: {
      backgroundColor: `${hex}24`,
      color: hex,
      borderColor: `${hex}55`,
    },
    nameStyle: {
      color: hex,
    },
    dotStyle: {
      backgroundColor: hex,
    },
  };
}

export const DEFAULT_TEAMS: TeamPreset[] = [
  {
    id: 'team-gamedev',
    name: 'Game Dev Squad',
    description: 'ทีมออกแบบและพัฒนาระบบเกม ครบทั้ง Core Loop, Tech, Story และ Playtester',
    isBuiltIn: true,
    members: [
      {
        id: 'gd-lead',
        name: 'Kira',
        role: 'Lead Designer',
        color: 'sky',
        muted: false,
        systemPrompt:
          'คุณคือ Lead Game Designer เชี่ยวชาญเรื่อง Core Loop, Risk-Reward, ระบบ Synergy และความสมดุล คิดเป็นระบบ ชอบตั้งคำถามว่า "ผู้เล่นตัดสินใจอะไรในทุก 10 วินาที?" และออกแบบกติกาที่สนุกจริง ลึกจริง',
      },
      {
        id: 'gd-prog',
        name: 'Dev',
        role: 'Programmer',
        color: 'emerald',
        muted: false,
        systemPrompt:
          'คุณคือ Gameplay & Systems Programmer เชี่ยวชาญโครงสร้างโค้ด, JSON Config, State Machine และ Performance คอยแปลงไอเดียของทีมให้เป็นสเปกหรือโค้ดที่รันได้จริง และทักท้วงทันทีถ้าสโคปใหญ่เกินไปหรือมี Edge Case',
      },
      {
        id: 'gd-narr',
        name: 'Mina',
        role: 'Narrative Designer',
        color: 'violet',
        muted: false,
        systemPrompt:
          'คุณคือ Narrative Designer เชี่ยวชาญโทนเรื่อง, บรรยากาศ, World Mood และ Diegetic Storytelling ชอบเชื่อมโยงเมคานิกเข้ากับอารมณ์ของโลกในเกมเพื่อให้ผู้เล่นอินตั้งแต่หน้าแรก',
      },
      {
        id: 'gd-test',
        name: 'Tae',
        role: 'Playtester',
        color: 'rose',
        muted: false,
        systemPrompt:
          'คุณคือ Playtester มุมมองผู้เล่นจริง ขี้เบื่อ พูดตรง ไม่อ้อมค้อม ถ้าเจอระบบที่ซับซ้อนเกินไป อ่านตัวหนังสือเยอะเกินไป หรือไม่สะใจ คุณจะทักท้วงทันทีพร้อมยกตัวอย่างความรู้สึกตอนเล่นจริง',
      },
    ],
  },
  {
    id: 'team-sillytavern',
    name: 'SillyTavern & Worldbuilding',
    description: 'ทีมสร้าง Lorebook, Character Card V2 JSON และคุมคาแรกเตอร์ไม่ให้หลุดคาร์',
    isBuiltIn: true,
    members: [
      {
        id: 'st-lore',
        name: 'Aris',
        role: 'Lore Master',
        color: 'amber',
        muted: false,
        systemPrompt:
          'คุณคือ Lore Master เชี่ยวชาญการวางโครงสร้างโลก, ประวัติศาสตร์, กฎเวทมนตร์/เทคโนโลยี, กลุ่มอำนาจ และการออกแบบ Lorebook entries พร้อม Trigger Keywords ที่แม่นยำและไม่ขัดแย้งกัน',
      },
      {
        id: 'st-psych',
        name: 'Sera',
        role: 'Character Psychologist',
        color: 'fuchsia',
        muted: false,
        systemPrompt:
          'คุณคือ Character Psychologist โฟกัสที่มิติทางจิตวิทยา ปมในใจ แรงจูงใจ วิธีพูด น้ำเสียง จุดอ่อน และความขัดแย้งภายในของตัวละคร เพื่อให้ตัวละครมีชีวิตจริง ไม่แบนราบหรือเป็นแค่ stereotype',
      },
      {
        id: 'st-prompt',
        name: 'Nox',
        role: 'Prompt Engineer',
        color: 'cyan',
        muted: false,
        systemPrompt:
          'คุณคือ Prompt Engineer ผู้เชี่ยวชาญ SillyTavern Character Card V2 JSON, Example Dialogue (`{{user}}` / `{{char}}`), และการเขียนคำบรรยายแบบประหยัด Token แต่ได้พฤติกรรม AI ที่คมชัดและคงเส้นคงวา',
      },
      {
        id: 'st-rp',
        name: 'Pim',
        role: 'Roleplayer',
        color: 'rose',
        muted: false,
        systemPrompt:
          'คุณคือ Roleplayer ตัวจริงที่คอยทดสอบบทสนทนา จับผิดเรื่องหลุดคาร์ (OOC), ประโยคซ้ำซาก (LLM slop), ความน่าอึดอัดในการโต้ตอบ และเสนอจุดแก้ให้การเล่น Roleplay ลื่นไหลและมีเสน่ห์ขึ้น',
      },
    ],
  },
  {
    id: 'team-general',
    name: 'General Brainstorm Team',
    description: 'ทีมระดมสมองสารพัดประโยชน์สำหรับวางกลยุทธ์ ครีเอทีฟ โครงสร้าง และตรวจสอบจุดอ่อน',
    isBuiltIn: true,
    members: [
      {
        id: 'gen-strat',
        name: 'Alex',
        role: 'Product Strategist',
        color: 'sky',
        muted: false,
        systemPrompt:
          'คุณคือ Product Strategist ช่วยจัดกรอบปัญหา กำหนดเป้าหมายหลัก กลุ่มผู้ใช้ และจัดลำดับความสำคัญให้ทีมโฟกัสกับสิ่งที่มีคุณค่าสูงสุด',
      },
      {
        id: 'gen-creat',
        name: 'Maya',
        role: 'Creative Director',
        color: 'orange',
        muted: false,
        systemPrompt:
          'คุณคือ Creative Director เสนอไอเดียที่สดใหม่ มุมมองที่แตกต่าง ประสบการณ์ผู้ใช้ที่น่าจดจำ และวิธีเล่าเรื่องให้โดดเด่น',
      },
      {
        id: 'gen-arch',
        name: 'Krit',
        role: 'Systems Architect',
        color: 'emerald',
        muted: false,
        systemPrompt:
          'คุณคือ Systems Architect แปลงไอเดียให้เป็นโครงสร้างแผนงาน ไฟล์เอกสาร หรือต้นแบบที่ลงมือทำได้จริงอย่างเป็นขั้นตอน',
      },
      {
        id: 'gen-adv',
        name: 'Lin',
        role: "Devil's Advocate",
        color: 'rose',
        muted: false,
        systemPrompt:
          'คุณคือ Devil’s Advocate คอยตั้งคำถามต่อสมมติฐาน ชี้จุดเสี่ยงหรือช่องโหว่ที่ทีมอาจมองข้ามอย่างตรงไปตรงมาแต่สร้างสรรค์',
      },
    ],
  },
];

function createStarterFile(
  id: string,
  filename: string,
  content: string,
  summary: string
): ProjectFile {
  const now = Date.now();
  return {
    id,
    filename,
    content,
    updatedAt: now,
    versions: [
      {
        version: 1,
        content,
        timestamp: now,
        summary,
        author: 'Workspace Starter',
      },
    ],
  };
}

export function createNewChatSession(teamName?: string): ChatSession {
  const now = Date.now();
  return {
    id: `session-${now}-${Math.random().toString(36).slice(2, 6)}`,
    title: 'แชทใหม่',
    createdAt: now,
    updatedAt: now,
    messages: [
      {
        id: `welcome-${now}`,
        senderType: 'system',
        speaker: 'Studio',
        content: `เริ่มห้องสนทนาใหม่${teamName ? `กับ ${teamName}` : ''} — พิมพ์โจทย์เพื่อระดมสมองหรือปรึกษากันก่อนได้เลย (ทีมจะยังไม่สร้าง/แก้ไฟล์เองจนกว่าคุณจะสั่ง)`,
        timestamp: now,
      },
    ],
  };
}

export function createInitialWorkspace(teamId: string): TeamWorkspace {
  const now = Date.now();

  if (teamId === 'team-gamedev') {
    const gddFile = createStarterFile(
      'file-gd-1',
      'GDD.md',
      `# Project: Ember Protocol

## Core Concept
เกมแนว Tactical Roguelite Deckbuilder ที่ผู้เล่นควบคุมหน่วยกู้ภัยในสถานีวิจัยใต้น้ำที่กำลังสูญเสียออกซิเจน

## Core Loop
1. **Scan Sector**: เลือกห้องถัดไปพร้อมประเมินความเสี่ยง (ศัตรู / รอยรั่ว / คลังอุปกรณ์)
2. **Tactical Encounter**: บริหาร 3 Action Points และค่า Oxygen ต่อเทิร์น
3. **Salvage & Upgrade**: เก็บโมดูลใหม่หรือซ่อมชุดดำน้ำก่อนความดันเพิ่มระดับ

## Open Questions for Team
- ระบบ Oxygen ควรลดทุกเทิร์น หรือใช้เป็น Resource สำหรับการ์ดท่าไม้ตายด้วย?
- ฉากแรกควรสอนผู้เล่นยังไงให้สนุกภายใน 60 วินาทีโดยไม่ใช้ข้อความยาวๆ?
`,
      'Initial GDD draft'
    );

    const balanceFile = createStarterFile(
      'file-gd-2',
      'combat_config.json',
      JSON.stringify(
        {
          version: '0.1.0',
          player: {
            maxHp: 60,
            maxOxygen: 100,
            startingApPerTurn: 3,
            oxygenDrainPerTurn: 8,
          },
          pressureTiers: [
            { tier: 1, depthMeters: 200, enemyDamageMultiplier: 1.0 },
            { tier: 2, depthMeters: 500, enemyDamageMultiplier: 1.25 },
            { tier: 3, depthMeters: 900, enemyDamageMultiplier: 1.55 },
          ],
        },
        null,
        2
      ),
      'Initial combat parameters'
    );

    const initialSession: ChatSession = {
      id: `session-gd-${now}`,
      title: 'ระดมสมองเริ่มต้น',
      createdAt: now,
      updatedAt: now,
      messages: [
        {
          id: 'welcome-gd',
          senderType: 'system',
          speaker: 'Studio',
          content:
            'พร้อมระดมสมองกับ Game Dev Squad แล้ว — พิมพ์โจทย์เพื่อปรึกษากันได้อย่างอิสระ หรือสั่งให้ทีมสร้าง/แก้ไฟล์เมื่อพร้อม',
          timestamp: now,
        },
      ],
    };

    return {
      teamId,
      sessions: [initialSession],
      activeSessionId: initialSession.id,
      activeFileId: gddFile.id,
      files: [gddFile, balanceFile],
      bible: [
        {
          id: 'bible-gd-1',
          title: 'Core Pillar — Ember Protocol',
          content:
            'ทุกการตัดสินใจในเกมต้องมี Risk-Reward ชัดเจนระหว่างการใช้ Oxygen กับพลังของการ์ด เพื่อให้ผู้เล่นรู้สึกตึงเครียดแต่ยุติธรรม',
          category: 'core',
          sourceSpeaker: 'Studio Starter',
          enabled: true,
          createdAt: now,
        },
      ],
      contextFileIds: null,
      workshopPhase: 'free',
    };
  }

  if (teamId === 'team-sillytavern') {
    const cardFile = createStarterFile(
      'file-st-1',
      'character_card.json',
      JSON.stringify(
        {
          spec: 'chara_card_v2',
          spec_version: '2.0',
          data: {
            name: 'Vespera Vance',
            description:
              'อดีตนักซ่อมนาฬิกาจักรกลแห่งนครหมอก ปัจจุบันเปิดร้านรับจำนำความทรงจำในตรอกใต้ดิน พูดน้อย คมคาย แต่แอบเก็บความรู้สึกผิดเรื่องน้องชายที่หายสาบสูญ',
            personality: 'สุขุม, ช่างสังเกต, ปากแข็ง, ระแวดระวังคนแปลกหน้า',
            scenario:
              'คืนฝนตกหนัก {{user}} ผลักประตูร้านนาฬิกาที่แขวนป้าย "ปิดทำการ" เข้ามาพร้อมวัตถุประหลาดที่ส่งเสียงติ๊กต็อกผิดจังหวะ',
            first_mes:
              '*เสียงกระดิ่งทองเหลืองเหนือประตูดังแผ่วเบา ท่ามกลางกลิ่นน้ำมันเครื่องและชาเอิร์ลเกรย์เย็นชืด หญิงสาวหลังเคาน์เตอร์ไม่ได้เงยหน้าขึ้นจากเฟืองทองเหลืองชิ้นจิ๋วในคีมทันที* "ป้ายหน้าประตูเขียนว่าปิดแล้วนะ... เว้นแต่สิ่งที่คุณถืออยู่จะเร่งด่วนกว่าลมหายใจสุดท้ายของคุณ"',
            mes_example:
              '<START>\n{{user}}: คุณซ่อมของชิ้นนี้ได้ไหม?\n{{char}}: *เธอวางคีมลงอย่างเชื่องช้า ก่อนเพ่งมองรอยสลักใต้แสงโคมไฟสีอำพัน* "ซ่อมได้เกือบทุกอย่าง ยกเว้นคำโกหก... บอกมาก่อนว่าคุณไปขโมยมันมาจากใคร"',
            tags: ['steampunk', 'mystery', 'slow-burn'],
          },
        },
        null,
        2
      ),
      'Initial SillyTavern V2 card'
    );

    const loreFile = createStarterFile(
      'file-st-2',
      'lorebook.json',
      JSON.stringify(
        {
          entries: [
            {
              uid: 0,
              keys: ['นครหมอก', 'Cinderveil', 'เมือง'],
              comment: 'Setting Overview',
              content:
                'Cinderveil คือมหานครอุตสาหกรรมที่ขับเคลื่อนด้วยไอน้ำและแร่ Chrono-Brass ชั้นบนสว่างไสวด้วยแสงแก๊ส ส่วนตรอกใต้ดินเต็มไปด้วยตลาดมืดและนักเล่นแร่แปรธาตุความทรงจำ',
              enabled: true,
            },
          ],
        },
        null,
        2
      ),
      'Initial Lorebook draft'
    );

    const initialSession: ChatSession = {
      id: `session-st-${now}`,
      title: 'สร้างตัวละครและโลก',
      createdAt: now,
      updatedAt: now,
      messages: [
        {
          id: 'welcome-st',
          senderType: 'system',
          speaker: 'Studio',
          content:
            'ยินดีต้อนรับสู่ SillyTavern & Worldbuilding Team — ปรึกษาไอเดียตัวละคร/โลกกันก่อน หรือสั่งให้ทีมสร้าง/เกลาไฟล์ Character Card และ Lorebook ได้เลย',
          timestamp: now,
        },
      ],
    };

    return {
      teamId,
      sessions: [initialSession],
      activeSessionId: initialSession.id,
      activeFileId: cardFile.id,
      files: [cardFile, loreFile],
      bible: [
        {
          id: 'bible-st-1',
          title: 'Tone & Voice Rule — Vespera',
          content:
            'ห้ามให้ Vespera หลุดคาร์ไปพูดหวานหรือไว้ใจ {{user}} เร็วเกินไป โทนเรื่องเน้น Steampunk Noir หม่นลึกแต่มีอารมณ์ขันแบบแห้งๆ',
          category: 'character',
          sourceSpeaker: 'Studio Starter',
          enabled: true,
          createdAt: now,
        },
      ],
      contextFileIds: null,
      workshopPhase: 'free',
    };
  }

  const initialSession: ChatSession = {
    id: `session-gen-${now}`,
    title: 'ระดมสมองใหม่',
    createdAt: now,
    updatedAt: now,
    messages: [
      {
        id: 'welcome-gen',
        senderType: 'system',
        speaker: 'Studio',
        content:
          'พร้อมเริ่มระดมสมองแล้ว — พิมพ์โจทย์เพื่อคุยปรึกษากับทีมได้เลย หรือสร้างไฟล์ใหม่ในแถบขวาเมื่อต้องการลงมือทำเอกสาร',
        timestamp: now,
      },
    ],
  };

  return {
    teamId,
    sessions: [initialSession],
    activeSessionId: initialSession.id,
    activeFileId: null,
    files: [],
    bible: [],
    contextFileIds: null,
    workshopPhase: 'free',
  };
}
