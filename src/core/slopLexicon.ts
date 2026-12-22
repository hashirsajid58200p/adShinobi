import type { SensitivityLevel, SlopSignalCategory } from './types';

export const SENSITIVITY_THRESHOLDS: Record<SensitivityLevel, number> = {
  light: 75,
  balanced: 55,
  strict: 38,
};

export interface PhraseRule {
  id: string;
  category: Exclude<SlopSignalCategory, 'cadence' | 'exemption'>;
  label: string;
  weight: number;
  pattern: RegExp;
}

export interface ExemptionRule {
  id: string;
  label: string;
  weight: number;
  pattern: RegExp;
}

export const AI_CLICHE_RULES: readonly PhraseRule[] = [
  {
    id: 'cliche-fast-paced',
    category: 'cliche',
    label: 'AI template opener ("fast-paced world")',
    weight: 24,
    pattern: /\bin today['’]?s fast[- ]paced (?:world|landscape|digital age|era)\b/i,
  },
  {
    id: 'cliche-in-an-era',
    category: 'cliche',
    label: 'AI template opener ("in an era where")',
    weight: 22,
    pattern: /\bin\s+an\s+era\s+where\b/i,
  },
  {
    id: 'cliche-delve',
    category: 'cliche',
    label: 'AI cliché ("delve into")',
    weight: 20,
    pattern: /\b(?:let['’]?s\s+)?delve\s+(?:deep(?:er)?\s+)?into\b/i,
  },
  {
    id: 'cliche-dive-into',
    category: 'cliche',
    label: 'Template opener ("let\'s dive into")',
    weight: 16,
    pattern: /\blet['’]?s\s+dive\s+(?:deep(?:er)?\s+)?into\b/i,
  },
  {
    id: 'cliche-important-to-note',
    category: 'cliche',
    label: 'AI filler ("it\'s important to note")',
    weight: 12,
    pattern: /\bit(?:['’]s|\s+is)\s+(?:important|worth|crucial)\s+to\s+note\b/i,
  },
  {
    id: 'cliche-in-conclusion',
    category: 'cliche',
    label: 'Essay closer ("in conclusion")',
    weight: 12,
    pattern: /\b(?:in conclusion|to sum up|all in all),/i,
  },
  {
    id: 'cliche-game-changer',
    category: 'cliche',
    label: 'Hype cliché ("game-changer")',
    weight: 12,
    pattern: /\bgame[- ]changer\b/i,
  },
  {
    id: 'cliche-rich-tapestry',
    category: 'cliche',
    label: 'LLM trope ("rich tapestry")',
    weight: 22,
    pattern: /\brich tapestry\b/i,
  },
  {
    id: 'cliche-testament',
    category: 'cliche',
    label: 'LLM trope ("stands as a testament")',
    weight: 22,
    pattern: /\b(?:stands|serves)\s+as\s+a\s+testament\b/i,
  },
  {
    id: 'cliche-unlock-power',
    category: 'cliche',
    label: 'Marketing slop ("unlock the power of")',
    weight: 22,
    pattern: /\bunlock(?:s|ing)?\s+the\s+(?:full\s+)?(?:power|potential)\s+of\b/i,
  },
  {
    id: 'cliche-heres-why',
    category: 'cliche',
    label: 'Listicle lead-in ("here\'s why:")',
    weight: 12,
    pattern: /\bhere['’]?s\s+(?:why|how|what)\s*:/i,
  },
  {
    id: 'cliche-brutal-truth',
    category: 'cliche',
    label: 'AI hook ("here\'s the brutal truth")',
    weight: 24,
    pattern: /\bhere['’]?s\s+the\s+(?:brutal|uncomfortable|hard|harsh)\s+truth\b/i,
  },
  {
    id: 'cliche-lets-be-honest',
    category: 'cliche',
    label: 'Template opener ("let\'s be honest:")',
    weight: 18,
    pattern: /\blet['’]?s\s+be\s+honest\s*[:—-]/i,
  },
  {
    id: 'cliche-break-it-down',
    category: 'cliche',
    label: 'Template transition ("let\'s break it down")',
    weight: 14,
    pattern: /\blet['’]?s\s+break\s+(?:it|this)\s+down\b/i,
  },
  {
    id: 'cliche-whether-beginner',
    category: 'cliche',
    label: 'SEO filler ("whether you\'re a beginner or")',
    weight: 18,
    pattern: /\bwhether\s+you(?:['’]re|\s+are)\s+a\s+(?:beginner|novice|seasoned)\s+or\b/i,
  },
  {
    id: 'cliche-revolutionize',
    category: 'cliche',
    label: 'Hype cliché ("revolutionize the way")',
    weight: 18,
    pattern: /\brevolutioniz(?:e|ing|ed)\s+the\s+way\b/i,
  },
  {
    id: 'cliche-ever-evolving',
    category: 'cliche',
    label: 'AI filler ("ever-evolving landscape")',
    weight: 20,
    pattern: /\bever[- ]evolving\s+(?:landscape|world|ecosystem|industry)\b/i,
  },
  {
    id: 'cliche-navigating-complexities',
    category: 'cliche',
    label: 'LLM trope ("navigating the complexities")',
    weight: 20,
    pattern: /\bnavigating\s+the\s+(?:complexities|nuances|challenges)\s+of\b/i,
  },
  {
    id: 'cliche-quietly-reshaping',
    category: 'cliche',
    label: 'LLM trope ("quietly reshaping")',
    weight: 22,
    pattern: /\b(?:quietly|silently)\s+(?:reshaping|transforming|redefining)\b/i,
  },
  {
    id: 'cliche-foster-culture',
    category: 'cliche',
    label: 'Corporate AI filler ("foster a culture of")',
    weight: 22,
    pattern: /\bfoster(?:s|ing)?\s+a\s+culture\s+of\b/i,
  },
  {
    id: 'cliche-elevate-your',
    category: 'cliche',
    label: 'Marketing slop ("elevate your...")',
    weight: 18,
    pattern:
      /\belevat(?:e|es|ing)\s+your\s+(?:daily\s+|brand|workflow|output|mental|user|trajectory|game|craft|career|business|productivity)\b/i,
  },
  {
    id: 'cliche-seamless-integration',
    category: 'cliche',
    label: 'Corporate AI filler ("seamless integration")',
    weight: 16,
    pattern: /\bseamless\s+integration\b/i,
  },
  {
    id: 'cliche-not-just-but',
    category: 'cliche',
    label: 'LLM antithesis ("it\'s not just X, it\'s Y")',
    weight: 12,
    pattern:
      /(?:\bit['’]?s\s+not|\bisn['’]?t)\s+(?:just|only|merely)\s+[^.!?\n]{3,45}[,;—–-]\s*it['’]?s\b/i,
  },
  {
    id: 'cliche-double-edged-sword',
    category: 'cliche',
    label: 'AI cliché ("double-edged sword")',
    weight: 10,
    pattern: /\bdouble[- ]edged\s+sword\b/i,
  },
  {
    id: 'cliche-harness-power',
    category: 'cliche',
    label: 'Marketing slop ("harness the power")',
    weight: 18,
    pattern: /\bharness(?:ing)?\s+the\s+power\s+of\b/i,
  },
];

export const ENGAGEMENT_BAIT_RULES: readonly PhraseRule[] = [
  {
    id: 'bait-unpopular-opinion',
    category: 'engagement-bait',
    label: 'Engagement bait ("Unpopular opinion:")',
    weight: 18,
    pattern: /\bunpopular\s+opinion\s*[:\-–—]/i,
  },
  {
    id: 'bait-hot-take',
    category: 'engagement-bait',
    label: 'Engagement bait ("Hot take:")',
    weight: 16,
    pattern: /\bhot\s+take\s*[:\-–—]/i,
  },
  {
    id: 'bait-read-that-again',
    category: 'engagement-bait',
    label: 'Engagement bait ("Read that again.")',
    weight: 24,
    pattern: /\bread\s+(?:that|this)\s+again\.?/i,
  },
  {
    id: 'bait-let-that-sink-in',
    category: 'engagement-bait',
    label: 'Engagement bait ("Let that sink in.")',
    weight: 24,
    pattern: /\blet\s+that\s+sink\s+in[.!]?/i,
  },
  {
    id: 'bait-most-people-dont-realize',
    category: 'engagement-bait',
    label: 'Bait hook ("Most people don\'t realize")',
    weight: 16,
    pattern: /\bmost\s+people\s+(?:don['’]?t|never)\s+realize\b/i,
  },
  {
    id: 'bait-most-people-sleep-on',
    category: 'engagement-bait',
    label: 'Bait hook ("Most people sleep on")',
    weight: 20,
    pattern: /\bmost\s+people\s+sleep\s+on\b/i,
  },
  {
    id: 'bait-so-you-dont-have-to',
    category: 'engagement-bait',
    label: 'Thread hook ("so you don\'t have to")',
    weight: 20,
    pattern: /\bso\s+you\s+don['’]?t\s+have\s+to\b/i,
  },
  {
    id: 'bait-thread-emoji',
    category: 'engagement-bait',
    label: 'Thread bait ("Thread 🧵" / "A thread")',
    weight: 22,
    pattern: /(?:\b(?:a\s+)?thread\s*🧵|🧵\s*(?:1\/\d+|thread)|\b1\/(?:[5-9]|[1-9]\d)\b)/i,
  },
  {
    id: 'bait-stop-scrolling',
    category: 'engagement-bait',
    label: 'Attention bait ("Stop scrolling")',
    weight: 24,
    pattern: /\bstop\s+scrolling\b/i,
  },
  {
    id: 'bait-agree-cta',
    category: 'engagement-bait',
    label: 'Engagement CTA ("Agree? 👇" / "Thoughts? 👇")',
    weight: 22,
    pattern: /\b(?:agree|thoughts|disagree)\?\s*(?:👇|⬇️|💬|let me know in the comments)/i,
  },
  {
    id: 'bait-comment-to-get',
    category: 'engagement-bait',
    label: 'Reply-farming CTA ("Comment X and I\'ll send")',
    weight: 38,
    pattern:
      /\b(?:comment|reply|dm|drop)\s+["'“”]?[a-z0-9_-]{1,20}["'“”]?\s+(?:below\s+|in\s+the\s+comments\s+)?and\s+i['’]?ll\s+(?:send|dm|share)\b/i,
  },
  {
    id: 'bait-bookmark-this',
    category: 'engagement-bait',
    label: 'Bookmark farming ("Bookmark this before")',
    weight: 20,
    pattern: /\b(?:bookmark|save)\s+this\s+(?:post|thread|now|before|for later)\b/i,
  },
  {
    id: 'bait-nobody-talking-about',
    category: 'engagement-bait',
    label: 'Clickbait hook ("Nobody is talking about")',
    weight: 16,
    pattern: /\b(?:nobody|no one)\s+is\s+talking\s+about\b/i,
  },
];

export const BOT_REPLY_PATTERNS: readonly PhraseRule[] = [
  {
    id: 'bot-came-here-to-say',
    category: 'bot-reply',
    label: 'Low-signal reply ("Came here to say this")',
    weight: 60,
    pattern: /^\s*(?:literally\s+)?came\s+here\s+to\s+say\s+this[.!💯🙌🔥\s]*$/i,
  },
  {
    id: 'bot-this-is-the-way',
    category: 'bot-reply',
    label: 'Low-signal reply ("This is the way")',
    weight: 60,
    pattern: /^\s*this\s+is\s+the\s+way[.!💯🙌\s]*$/i,
  },
  {
    id: 'bot-couldnt-agree-more',
    category: 'bot-reply',
    label: 'Generic bot agreement ("Couldn\'t agree more")',
    weight: 60,
    pattern: /^\s*(?:i\s+)?couldn['’]?t\s+agree\s+more[.!💯🙌🔥👏\s]*$/i,
  },
  {
    id: 'bot-great-post',
    category: 'bot-reply',
    label: 'Generic bot praise ("Great post, thanks for sharing")',
    weight: 65,
    pattern:
      /^\s*(?:great|awesome|amazing|insightful|fantastic)\s+(?:post|thread|share|point)[,!]?\s*(?:thanks?\s+for\s+sharing)?[.!💯🙌🔥👏🚀\s]*$/i,
  },
  {
    id: 'bot-just-this',
    category: 'bot-reply',
    label: 'Low-signal reply ("This." / "100% this")',
    weight: 58,
    pattern:
      /^\s*(?:100%\s+|so\s+much\s+)?(?:this(?:\s+right\s+here)?|facts|preach|fr|real|underrated\s+(?:comment|post|take))[.!💯👆🙌🔥👏\s]*$/i,
  },
  {
    id: 'bot-spot-on',
    category: 'bot-reply',
    label: 'Generic bot reply ("Spot on!")',
    weight: 58,
    pattern:
      /^\s*(?:spot\s+on|well\s+said|nail\s+on\s+the\s+head|so\s+true|louder\s+for\s+the\s+people\s+in\s+the\s+back|(?:i\s+)?needed\s+to\s+hear\s+this(?:\s+today)?|following\s+for\s+more|(?:pure\s+)?gold(?:[.,!\s]+pure\s+gold)?)[.!💯👏🙌🔥🙏🚀❤️\s]*$/i,
  },
];

export const AI_COMMENT_OPENER_RULES: readonly PhraseRule[] = [
  {
    id: 'bot-ai-praise-opener',
    category: 'bot-reply',
    label: 'Generic AI comment opener ("Love this perspective!")',
    weight: 22,
    pattern:
      /^\s*(?:great\s+insights?|love\s+this\s+perspective|such\s+a\s+valuable\s+reminder|what\s+a\s+great\s+take)[!.,]/i,
  },
];

export const FALSE_POSITIVE_EXEMPTIONS: readonly ExemptionRule[] = [
  {
    id: 'exempt-code-block',
    label: 'Contains fenced code block or diff hunk',
    weight: -32,
    pattern: /```[\s\S]{10,}```|^@@\s+-\d+,\d+\s+\+\d+,\d+\s+@@/m,
  },
  {
    id: 'exempt-stack-trace',
    label: 'Contains stack trace or error diagnostic',
    weight: -28,
    pattern:
      /(?:\bat\s+[\w.$]+\s*\([^)]+:\d+:\d+\)|Traceback \(most recent call last\)|TypeError:|ReferenceError:|ENOENT:|SIGSEGV|exit code \d+)/,
  },
  {
    id: 'exempt-cli-commands',
    label: 'Contains concrete CLI flags or shell commands',
    weight: -22,
    pattern:
      /(?:^|\s)(?:git|npm|pnpm|cargo|docker|kubectl|curl|rg|grep|pytest|vitest|go\s+test|rustc|ffmpeg)\s+[^\n]*--?[a-z0-9-]+/i,
  },
  {
    id: 'exempt-technical-urls',
    label: 'Links to issue tracker, commit, RFC, or docs',
    weight: -24,
    pattern:
      /https?:\/\/(?:github\.com\/[\w.-]+\/[\w.-]+\/(?:issues|pull|commit|blob)\/|datatracker\.ietf\.org|developer\.mozilla\.org|bugzilla\.|arxiv\.org\/abs\/)/i,
  },
  {
    id: 'exempt-inline-code-density',
    label: 'Contains concrete inline code, identifiers, or file paths',
    weight: -20,
    pattern:
      /(?:`[^`\n]{2,60}`[\s\S]*`[^`\n]{2,60}`|(?:src|lib|pkg|cmd)\/[\w.-]+\/[\w.-]+\.(?:ts|tsx|js|py|rs|go|c|cpp|h|css|sql)|\b[a-z][a-z0-9]+_[a-z0-9]+_[a-z0-9_]+\b)/,
  },
  {
    id: 'exempt-concrete-measurements',
    label: 'Contains concrete physical or engineering measurements',
    weight: -14,
    pattern:
      /(?:\b\d+(?:\.\d+)?\s*(?:ms|MB|GB|TB|GW|kg|mm|cm|km|°[CF]|[0-9]C|[0-9]F|Hz|rpm|fps)\b|\bv\d+\.\d+\.\d+\b|\bBIOS\s+\d+\.\d+)/,
  },
  {
    id: 'exempt-technical-reporting',
    label: 'Contains empirical or post-incident reporting terminology',
    weight: -14,
    pattern:
      /\b(?:peer[- ]reviewed|randomized\s+trial|post[- ]?incident|post[- ]?mortem|root\s+cause|p95|p99|cold[- ]start|reproduc(?:ed|tion)|benchmark(?:s|ed|ing)?|audit\s+log)\b/i,
  },
];
