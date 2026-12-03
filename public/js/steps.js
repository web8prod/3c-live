// Definitions of the training steps 2〜8 (工程2〜8).
// Step 1 is the original 3C analysis (room.html / analyze.html).
//
// Each step declares:
//   - columns : sticky-note columns shown to participants (same UI as the 3C board)
//   - inputs  : which earlier steps feed this one (shown as "前工程からの入力")
//   - buildPrompt(ctx) : the prompt copied to claude.ai / ChatGPT (or sent via API)
//   - decision : label of the value the facilitator fixes at the end of the step
//
// ctx passed to buildPrompt / helpers:
//   ctx.room            room record
//   ctx.notes3c         array of 3C notes  { category, sub, text, authorName }
//   ctx.stepNotes(step) array of step notes { category, sub, text, authorName }
//   ctx.data(step, key) saved string for (step, key) or ""
//   ctx.prior(step)     decision if set, otherwise result, otherwise ""

import { CATEGORIES, formatDate } from "./common.js";

export const TOTAL_STEPS = 8;

// Column palettes (index → CSS class, see style.css "Step boards")
export const COLUMN_COLORS = ["col-a", "col-b", "col-c", "col-d", "col-e"];

export const STEP1 = {
  id: 1,
  title: "AI活用3C分析→バリュープロポジション創出",
  short: "3C分析",
  icon: "🎯",
  decision: { label: "未来バリュープロポジション（決定）", placeholder: "AIの3案から選んだ／磨いたバリュープロポジションを貼り付け" }
};

// ---------- formatting helpers ----------
const fmtList = arr => arr.length ? arr.map(t => `- ${t}`).join("\n") : "- （データなし）";

function groupBySub(notes) {
  const bySub = new Map();
  for (const n of notes) {
    if (!bySub.has(n.sub)) bySub.set(n.sub, []);
    bySub.get(n.sub).push(n.text);
  }
  if (bySub.size === 0) return "（データなし）";
  return [...bySub.entries()].map(([sub, texts]) =>
    `### ${sub}\n` + fmtList(texts)
  ).join("\n\n");
}

/** 3C notes of one category, grouped by sub-theme. */
export function notes3cSection(ctx, category) {
  return groupBySub(ctx.notes3c.filter(n => n.category === category));
}

/** Step notes grouped by column and sub-theme. */
export function stepNotesSection(ctx, step) {
  const def = getStep(step);
  const notes = ctx.stepNotes(step);
  if (!notes.length) return "（付箋なし）";
  return def.columns.map(col => {
    const list = notes.filter(n => n.category === col.key);
    if (!list.length) return null;
    return `## ${col.label}\n${groupBySub(list)}`;
  }).filter(Boolean).join("\n\n");
}

function priorBlock(ctx, step, label) {
  const v = ctx.prior(step);
  return `## ${label}（工程${step}の結果）\n${v ? v : "（未入力。工程" + step + "の結果を先に保存してください）"}`;
}

function sessionBlock(ctx, step) {
  const r = ctx.room || {};
  const dateStr = r.scheduledAt ? formatDate(r.scheduledAt) : "";
  return `# セッション情報
- セッション名: ${r.title || "（無題のセッション）"}${r.hostName ? `\n- 主催者: ${r.hostName}` : ""}${dateStr ? `\n- 開催日時: ${dateStr}` : ""}
- 工程: ${step}. ${getStep(step).title}`;
}

/**
 * Closing instruction appended to each step prompt: the AI ends its answer with
 * a short memo in a code block that the facilitator pastes into 「決定事項」.
 * That memo becomes the input of the next step.
 */
function handoff(next, items) {
  const nextDef = getStep(next);
  return `

# 最後に必ず: 次の工程への引き継ぎメモ
回答の一番最後に、次の「工程${next}: ${nextDef ? nextDef.title : ""}」にそのまま貼れる引き継ぎメモを、コードブロック（\`\`\` で囲む）で出してください。
- 見出しは「工程${next}への引き継ぎ」
- 中身: ${items}
- 400字以内。箇条書き。画像や表は使わず文字だけで
- このメモは BrandMarketing Live の「決定事項」欄に貼り付けて、次の工程の AI への入力になります`;
}

const INTRO = "あなたは経営戦略・ブランドマーケティングのトップコンサルタントです。中小企業の経営者チームと進めている「攻めのDX・AI活用ブランドマーケティング戦略構築講座」のワークショップで、参加者が出した付箋と前工程の結果をもとに、次の成果物を作ってください。日本語で、優秀なマーケターらしい鋭い洞察を含めて、Markdown で書いてください。";

// ---------- step definitions ----------
export const STEPS = [
  {
    id: 2,
    title: "市場細分化／見込み客の再考",
    short: "市場細分化",
    icon: "🧩",
    goal: "3Cの顧客付箋から市場を6セグメントに分け、AIでスコアリングと構成比を出し、主・副の優先ターゲット2つを選びます（写真入りポスターも生成）。",
    participantGuide: "「どんな人たちのかたまりがいるか」を思いつくまま付箋に。今のお客様も、来てほしいお客様も。",
    columns: [
      { key: "segment", label: "セグメント案",
        subs: ["属性で分ける", "困りごとで分ける", "利用シーンで分ける", "買い方で分ける"] },
      { key: "prospect", label: "見込み客のヒント",
        subs: ["今のお客様", "来てほしいお客様", "来なくていいお客様"] }
    ],
    inputs: [{ step: 1, label: "バリュープロポジション" }, { notes3c: "customer", label: "3C: 顧客の付箋" }],
    decision: { label: "優先ターゲット（決定・主と副の2つ）", placeholder: "例: 主: ビジネス手土産層（保険営業・経営者）／副: 日常の和菓子習慣層（毎日の小さな楽しみ）" },
    buildPrompt(ctx) {
      return `${INTRO}

${sessionBlock(ctx, 2)}

${priorBlock(ctx, 1, "バリュープロポジション")}

# 3C分析で集めた「顧客」の付箋
${notes3cSection(ctx, "customer")}

# この工程で参加者が出した付箋
${stepNotesSection(ctx, 2)}

---

# 進め方（2段階）
**第1段階**: まず下の「分析」だけを出し、最後に「主ターゲットと副ターゲットをどの2つにしますか？番号で答えてください」と質問して止まってください。
**第2段階**: 私が2つ選んだら、その2つを主・副として「ポスター」と「ペルソナの種」を出してください。

# 第1段階: 分析
1. 年齢・性別ではなく「購入目的・利用場面・解決したい困りごと」で切った**顧客セグメントを 6 つ**。各セグメントに: 番号／名前／一言キャッチ／どんな人か（2〜3行）／代表的な困りごと 3 つ／求める価値（1行）／推定構成比（%。6つの合計が100%）
2. **スコアリング表**（Markdown）: 市場規模／バリュープロポジションとの適合／競合の少なさ／自社が届きやすいか／今後の成長性 を 1〜5 点、合計点つき
3. 推奨する**主ターゲット・副ターゲットの候補**と理由（各4点）
4. **見込み客の再定義**: 「〜ではなく〜」の形で 3 つ

## 第1段階の出力フォーマット
## セグメント一覧（6つ）
## スコアリング表
## 推定構成比（%）
## 推奨ターゲット（主・副の候補）
## 見込み客の再定義
→ 最後に質問して止まる

# 第2段階: ポスター（A4横・1枚の PDF）＋ペルソナの種
次のレイアウトの1枚を **A4横の PDF ファイル**で作ってください（人物写真は画像生成で作って配置）。文字は日本語で読める大きさに。
- 上部: 店名、タイトル「顧客セグメントとターゲット戦略」、サブタイトル、セッション名と「工程2: 市場細分化／見込み客の再考」
- 中段: 6枚のセグメントカードを横並び。各カードに番号・名前・一言・その人物のイメージ写真（日本人。実在の人物に似せない。年齢層と利用場面が伝わる写真）・推定構成比・困りごと3つ・求める価値
- 下段左: スコアリング表／下段中央: 推定構成比の円グラフ（6セグメント、%表示）／下段右: 選ばれた主ターゲット・副ターゲット（王冠マーク、選んだ理由を各4点）と「見込み客の再定義」3つ
- 最下部: ブランドが目指す姿を一文で
PDF が作れない環境なら画像1枚で、画像も作れない環境なら同じレイアウトを A4横で印刷できる HTML（CSS込み・1ファイル）で出力してください。
最後に、選んだ2つのターゲットそれぞれの**ペルソナの種**（仮名・年齢・職業・家族・一言）を書いてください。次の工程でこの2人のペルソナを作ります。${handoff(3, "選んだ主ターゲット・副ターゲットそれぞれの名前／どんな人か（1行）／代表的な困りごと／求める価値、2人分の「ペルソナの種」（仮名・年齢・職業・一言）、見込み客の再定義（1行）")}`;
    }
  },

  {
    id: 3,
    title: "AIベースペルソナの再考",
    short: "ペルソナ",
    icon: "🧑‍💼",
    goal: "優先ターゲット（主・副）をもとに、行動・感情・購買傾向まで具体化したペルソナ2人をAIで生成します。",
    participantGuide: "優先ターゲットに近い「実際のお客様」を思い出して、口ぐせ・きっかけ・行動・不安を付箋に。",
    columns: [
      { key: "material", label: "ペルソナの材料",
        subs: ["よく聞く言葉・口ぐせ", "来店・購入のきっかけ", "普段の行動・情報源", "不安・ためらい"] }
    ],
    inputs: [{ step: 2, label: "優先ターゲット" }, { step: 1, label: "バリュープロポジション" }, { notes3c: "customer", label: "3C: 顧客の付箋" }],
    decision: { label: "採用ペルソナ（2人の要約）", placeholder: "例: A: 佐藤さん 42歳・保険営業・手土産で信頼を作りたい／B: 田中さん 34歳・会社員・毎日の小さな楽しみに和菓子…" },
    buildPrompt(ctx) {
      return `${INTRO}

${sessionBlock(ctx, 3)}

${priorBlock(ctx, 2, "優先ターゲット")}

${priorBlock(ctx, 1, "バリュープロポジション")}

# 3C分析で集めた「顧客」の付箋
${notes3cSection(ctx, "customer")}

# この工程で参加者が出した付箋（実際のお客様のエピソード）
${stepNotesSection(ctx, 3)}

---

# 依頼
優先ターゲットの**主ターゲットと副ターゲット、それぞれ 1 人ずつ、合計 2 人のペルソナ**を、付箋の生の言葉を活かして具体的に描いてください。架空でも構いませんが、付箋にある事実と矛盾しないこと。前工程で「ペルソナの種」（仮名・年齢など）が決まっていれば、それを引き継いでください。

# 出力フォーマット（2人分、同じ構成で）
## ペルソナA（主ターゲット）: 〔名前〕 ／ ## ペルソナB（副ターゲット）: 〔名前〕
- **基本情報**: 年齢 / 職業 / 家族 / 住まい / 年収感 / よく使うデバイス・SNS
- **ある1日の行動**: 朝〜夜の流れを 5〜7 行で
- **価値観・口ぐせ**: 3つ
### 行動特性
- 情報収集の仕方 / 相談する相手 / 比較する軸 / 決めるまでの期間
### 感情の動き
| 段階 | 気持ち | 不安・ためらい | 背中を押すもの |
| 認知 / 興味 / 比較 / 購入 / 利用後 の 5 行 |
### 購買傾向
- 決め手 / 価格感度 / 誰が決裁するか / 買った後に期待すること
### この人が自社に求めていること（一言）
### 要約（3行）

## 2人の違い（表）
年齢層・来店のきっかけ・重視すること・NGなこと・響くメッセージ を A/B で比較

## ペルソナシート（A4横・1枚の PDF）
2人のペルソナを左右に並べた1枚を **A4横の PDF ファイル**で作ってください（人物写真は画像生成で作って配置）。各人に: 名前・年齢・職業・イメージ写真（日本人。実在の人物に似せない）・一言・1日の流れ・感情の動き・購買の決め手・自社に求めること。文字は日本語で読める大きさに。
PDF が作れない環境なら画像1枚で、画像も作れない環境なら同じレイアウトを A4横で印刷できる HTML（CSS込み・1ファイル）で出力してください。${handoff(4, "ペルソナA（主）とB（副）それぞれの名前・年齢・職業・家族／一言（口ぐせ）／情報収集の仕方／購買の決め手／不安・ためらい／自社に求めていること、そして2人の違い（1行）")}`;
    }
  },

  {
    id: 4,
    title: "ポジショニングの再考",
    short: "ポジショニング",
    icon: "🗺️",
    goal: "競合の付箋と口コミ・SNSの声から2軸マップを作り、空いているポジションを見つけます。",
    participantGuide: "競合ごとに「強み・弱み・価格帯・雰囲気」を付箋に（頭に競合名を書く）。口コミやSNSで見かけた声もそのまま。",
    columns: [
      { key: "competitor", label: "競合の特徴",
        subs: ["強み・売り", "弱み・不満", "価格帯", "見た目・雰囲気"] },
      { key: "voice", label: "口コミ・SNSの声",
        subs: ["自社への口コミ", "競合への口コミ", "SNSで話題のこと", "選ばれる理由／選ばれない理由"] }
    ],
    inputs: [{ step: 1, label: "バリュープロポジション" }, { step: 3, label: "ペルソナ" }, { notes3c: "competitor", label: "3C: 競合の付箋" }, { notes3c: "company", label: "3C: 自社の付箋" }],
    decision: { label: "ポジショニング（決定）", placeholder: "例: 〔ペルソナ〕にとって、自社は〔軸A〕×〔軸B〕の空白を埋める唯一の〜" },
    buildPrompt(ctx) {
      return `${INTRO}

${sessionBlock(ctx, 4)}

${priorBlock(ctx, 1, "バリュープロポジション")}

${priorBlock(ctx, 3, "ペルソナ")}

# 3C分析で集めた「競合」の付箋
${notes3cSection(ctx, "competitor")}

# 3C分析で集めた「自社」の付箋
${notes3cSection(ctx, "company")}

# この工程で参加者が出した付箋（競合の特徴・口コミ/SNSの声）
${stepNotesSection(ctx, 4)}

---

# 依頼
1. ペルソナが選ぶときに本当に気にしている軸を踏まえ、**ポジショニングマップの2軸の候補を 3 組** 提案してください（各軸は両端の言葉で定義。例: 「壊れてから対応 ↔ 壊れる前から関わる」）。
2. 最も差別化が見えやすい 1 組を選び、自社と主な競合を **-5〜+5 の座標で配置した表** にしてください（根拠は付箋・口コミの言葉を引用）。
3. マップ上の**空きポジション**を 2〜3 個挙げ、それぞれ「ペルソナが求めているか」「バリュープロポジションと合うか」「自社の資源で取れるか」を◎○△で評価してください。
4. 最終的なポジショニングを次の型の**一文**で書いてください: 「〔ペルソナ〕にとって、〔自社〕は〔カテゴリ〕の中で唯一〔独自価値〕を提供する存在である。なぜなら〔根拠〕。」
5. このポジションを取るときのリスクと打ち手を 3 つ。

# 出力フォーマット
## 2軸の候補（3組）
## 採用する2軸とマップ
（Markdown表: 名前 / 横軸座標 / 縦軸座標 / 根拠）
## 空きポジションの評価
## ポジショニング・ステートメント
## リスクと打ち手${handoff(5, "採用した2軸（両端の言葉）／自社と主な競合の位置（1行ずつ）／狙う空きポジション／ポジショニング・ステートメント（一文）")}`;
    }
  },

  {
    id: 5,
    title: "ブランドコンセプト立案",
    short: "コンセプト",
    icon: "💡",
    goal: "バリュープロポジションとペルソナから、ブランドコンセプト（会社を一言で表す言葉）とブランドストーリー案をAIで出し、トーナメントで決めます。キャッチコピーは工程6で作ります。",
    participantGuide: "全員が「会社を一言で表す」案を書く。お客様に言われて嬉しかった言葉や、自分たちのこだわりも付箋に。",
    columns: [
      { key: "concept", label: "コンセプトの素材",
        subs: ["コンセプト案（会社を一言で）", "大事にしたい言葉", "お客様に言われて嬉しかった言葉", "らしさ・こだわり"] }
    ],
    inputs: [{ step: 1, label: "バリュープロポジション" }, { step: 3, label: "ペルソナ" }, { step: 4, label: "ポジショニング" }],
    decision: { label: "ブランドコンセプト（決定）", placeholder: "例: 一家にひとり、いつもの相棒" },
    buildPrompt(ctx) {
      return `${INTRO}

${sessionBlock(ctx, 5)}

${priorBlock(ctx, 1, "バリュープロポジション")}

${priorBlock(ctx, 3, "ペルソナ")}

${priorBlock(ctx, 4, "ポジショニング")}

# この工程で参加者が出した付箋
${stepNotesSection(ctx, 5)}

---

# 依頼
ブランドコンセプト＝「自分たちが提供したい価値を一言にしたもの」です。ブランドイメージ（お客様から見えている姿）と混同しないでください。

広告用のキャッチコピーはこの工程では作りません（工程6で作ります）。

1. 参加者の付箋（特に「コンセプト案（会社を一言で）」）を活かしつつ、**コンセプト文（1〜2文）を 3 案**。各案に「込めた価値」と「ペルソナがどう感じるか」を 1 行ずつ。
2. **ブランドストーリー案を 2 本**（各 300 字程度。お客様の困りごと → 自社の想い → 約束、の流れ）。
3. 参加者がトーナメントで決められるように、参加者の「コンセプト案」とコンセプト文 3 案を合わせた**1回戦の組み合わせ**と、比べるときの**判断基準 3 つ**を提示してください。

# 出力フォーマット
## コンセプト文（3案）
| No. | コンセプト文 | 込めた価値 | ペルソナの感じ方 |
## ブランドストーリー案（2本）
## トーナメント表と判断基準${handoff(6, "推奨するブランドコンセプト（一言。トーナメントで変わったら書き換える前提）／コンセプト文／ブランドストーリーの要約（3行）／大事にする言葉")}`;
    }
  },

  {
    id: 6,
    title: "クリエイティブ要素立案",
    short: "クリエイティブ",
    icon: "🎨",
    goal: "決まったコンセプトから、一流コピーライターの視点でキャッチコピーとネーミングのおすすめ5選、メインカラー案をAIで出し、評価します。",
    participantGuide: "キャッチコピーに使いたい言葉、名前をつけたいもの（商品・サービスなど）、コンセプトから浮かぶ色・雰囲気、参考にしたいブランド、避けたい表現を付箋に。",
    columns: [
      { key: "image", label: "イメージの材料",
        subs: ["キャッチコピーに使いたい言葉", "ネーミングしたいもの・案", "色のイメージ", "雰囲気・トーン", "参考にしたいブランド", "避けたい表現"] }
    ],
    inputs: [{ step: 5, label: "ブランドコンセプト" }, { step: 3, label: "ペルソナ" }, { step: 4, label: "ポジショニング" }],
    decision: { label: "採用キャッチコピー／ネーミング／カラー（決定）", placeholder: "例: キャッチ「和菓子で、人と地域をつなぐ。」／ネーミング「つるのひととき」／メイン #8B2E3C（深い紅）" },
    buildPrompt(ctx) {
      return `${INTRO}

${sessionBlock(ctx, 6)}

${priorBlock(ctx, 5, "ブランドコンセプト")}

${priorBlock(ctx, 3, "ペルソナ")}

${priorBlock(ctx, 4, "ポジショニング")}

# この工程で参加者が出した付箋
${stepNotesSection(ctx, 6)}

---

# 依頼
ここからは、数々の広告賞を受賞してきた**一流のコピーライター**として考えてください。ブランドコンセプトを、ペルソナの心に一瞬で届く言葉と、呼ばれ続ける名前に変えるのが仕事です。

## A. キャッチコピー おすすめ5選
1. まず頭の中で、切り口を変えて 30 案以上を出してください（ベネフィット型 / 情緒型 / 問いかけ型 / 宣言型 / お客様の言葉型 / 地域・季節型 など）。この 30 案は出力しなくて構いません。
2. その中から、プロの目で**最も強い 5 案**だけを選び、1位〜5位のランキングで出してください。
3. 各案に次を書いてください。
   - **キャッチコピー**（20字以内が目安。声に出して気持ちいいリズムで）
   - **ボディコピー**（キャッチの下に添える 1〜2 文）
   - **狙い**: どのペルソナの、どんな気持ちを動かすか
   - **効いている技法**: 対比・反復・意外性・言い切り・余白など
   - **使う場所**: 看板・のれん・パッケージ・Web のトップ・SNS・名刺 など
   - **プロの一言**: なぜこの案が強いのか、コピーライターとしての講評
4. 5 案の中で**イチオシを 1 つ**決め、決め手を 3 行で。
5. 避けるべき言葉・ありがちな表現（他社でも言えてしまう言葉）を 5 つ、理由つきで。
6. 参加者が出した付箋の言葉は、できるだけ活かしてください。活かした場合は、どの付箋の言葉かを示してください。

## B. ネーミング おすすめ5選
1. 名前をつける対象は、参加者の付箋「ネーミングしたいもの・案」から読み取ってください（新商品・サービス・セット・店内の場所・会員制度など）。付箋に無ければ、ブランドコンセプトを体現する**看板商品またはサービス**の名前を考えてください。対象が複数あれば、一番大事なもの 1 つに絞り、その理由を一言。
2. 頭の中で 30 案以上を出し（造語 / 和語・やまと言葉 / 地名・季節 / 人の気持ち / 音の響き重視 など）、プロの目で**最も強い 5 案**を 1位〜5位で出してください。
3. 各案に次を書いてください。
   - **ネーミング**（読み仮名つき。声に出しやすく、覚えやすく）
   - **由来・込めた意味**
   - **ひとことコピー**（名前の横に添える一文）
   - **狙い**: どのペルソナに、どう呼ばれたいか
   - **使いやすさ**: 口頭で伝わるか / 検索で見つかるか / ロゴにしたときの見え方
   - **プロの一言**
4. 5 案の中で**イチオシを 1 つ**決め、決め手を 3 行で。
5. 注意点: 一般的すぎる名前、他社の商標と重なりそうな名前は避けてください。最終決定の前に、特許庁の商標検索（J-PlatPat）とネット検索で確認するよう一言添えてください。
6. 参加者が出した付箋の言葉は、できるだけ活かしてください。

## C. カラーパレット案（3つ）
各案に メインカラー / サブカラー / アクセントカラー の HEX コード（#RRGGBB 形式で必ず書く）、色の意味、ペルソナへの印象、使いどころ（看板・Web・パッケージなど）。イチオシのキャッチコピーと合わせたときの見え方も一言。

## D. トーン＆マナー
使う言葉 / 使わない言葉 / 写真・イラストの方向性 / 書体の方向性。

## E. 評価表
キャッチコピー5選・ネーミング5選・カラー案3つを「ペルソナ適合 / 競合との差別化 / コンセプトとの一貫性 / 覚えやすさ・使いやすさ」で 1〜5 点評価し、合計点を出してください。

# 出力フォーマット
## キャッチコピー おすすめ5選（1位〜5位）
（案ごとに見出し。キャッチコピー / ボディコピー / 狙い / 効いている技法 / 使う場所 / プロの一言）
## イチオシと決め手
## 避けたい言葉
## ネーミング おすすめ5選（1位〜5位）
（案ごとに見出し。ネーミングと読み / 由来・込めた意味 / ひとことコピー / 狙い / 使いやすさ / プロの一言）
## ネーミングのイチオシと決め手
## カラーパレット案（3案）
（案ごとに見出し。HEX は #RRGGBB 形式）
## トーン＆マナー
## 評価表
（Markdown表）${handoff(7, "イチオシのキャッチコピーとボディコピー／おすすめ5選のキャッチコピー（1行ずつ）／ネーミングの対象とイチオシの名前（読み・由来）／推奨カラー（メイン・サブ・アクセントの HEX と意味）／トーン＆マナー（使う言葉・使わない言葉・写真の方向性）")}`;
    }
  },

  {
    id: 7,
    title: "マーケティングファネル設計",
    short: "ファネル",
    icon: "🔻",
    goal: "認知〜購買〜紹介の各段階で、①今やっている施策と内容、②これから追加する施策と内容を分けて付箋で出し、ファネルを設計します。",
    participantGuide: "まず各段階の「今やっている施策」を、次に「これから追加する施策」を付箋に。1枚に1つ、「媒体：内容」の形で（例: Instagram：施工事例を週2回）。",
    columns: [
      { key: "aware",    label: "認知",        subs: ["今やっている施策", "これから追加する施策"] },
      { key: "interest", label: "興味・関心",  subs: ["今やっている施策", "これから追加する施策"] },
      { key: "compare",  label: "比較・検討",  subs: ["今やっている施策", "これから追加する施策"] },
      { key: "buy",      label: "購買",        subs: ["今やっている施策", "これから追加する施策"] },
      { key: "refer",    label: "継続・紹介",  subs: ["今やっている施策", "これから追加する施策"] }
    ],
    inputs: [{ step: 3, label: "ペルソナ" }, { step: 5, label: "ブランドコンセプト" }, { step: 6, label: "クリエイティブ要素" }, { step: 4, label: "ポジショニング" }],
    decision: { label: "ファネル設計（決定メモ）", placeholder: "例: 認知=今: 地域紙／追加: Instagram施工事例、比較=追加: LINE相談、購買=今: 点検無料、紹介=追加: 年1回の家の健康診断…" },
    buildPrompt(ctx) {
      return `${INTRO}

${sessionBlock(ctx, 7)}

${priorBlock(ctx, 3, "ペルソナ")}

${priorBlock(ctx, 5, "ブランドコンセプト")}

${priorBlock(ctx, 6, "クリエイティブ要素")}

${priorBlock(ctx, 4, "ポジショニング")}

# この工程で参加者が出した付箋（段階ごとの「今やっている施策」と「これから追加する施策」）
付箋は「媒体：内容」の形で書かれています。見出しが「媒体」「内容」の付箋は、以前の書き方で出されたものです（今やっているか、これからかの区別なし）。
${stepNotesSection(ctx, 7)}

---

# 依頼
ペルソナが「認知 → 興味・関心 → 比較・検討 → 購買 → 継続・紹介」と進むマーケティングファネルを、**今やっている施策**と**これから追加する施策**に分けて設計してください。参加者の付箋を必ず活かし、足りない部分を補ってください。

1. **今やっている施策の棚卸し**（Markdown表。行 = 5 段階）: 段階 / 今やっている施策（媒体：内容） / ペルソナとコンセプトに合っているか（◎○△） / 続ける・改善する・やめる と理由。施策が無い段階は「空白」と明記。
2. **これから追加する施策**（Markdown表。行 = 5 段階）: 段階 / この段階のペルソナの心理 / 追加する施策（媒体：内容。参加者案＋補完。補完には（AI案）と付ける） / 次の段階へ進ませる仕掛け / KPI
3. **ファネルの全体像**: 段階ごとに「今」と「追加」を並べて1行ずつ。空白の段階が埋まったかを確認。
4. 各段階の内容がブランドコンセプト・トーン＆マナーと矛盾していないかのチェック（気になる点を 3 つまで）。
5. 最も効果が出やすい**強化ポイント 3 つ**（理由と最初の一手）。

# 出力フォーマット
## 今やっている施策の棚卸し
## これから追加する施策
## ファネルの全体像
## コンセプトとの整合チェック
## 強化ポイント（3つ）${handoff(8, "段階ごと（認知・興味・比較・購買・継続紹介）に「続ける施策」と「追加する施策」を1行ずつ／やめる施策／強化ポイント3つ／主要KPI")}`;
    }
  },

  {
    id: 8,
    title: "アクションプランの検討",
    short: "アクション",
    icon: "🚀",
    goal: "工程1〜7を統合し、担当・期限・優先度つきの施策一覧に落とします。",
    participantGuide: "「すぐやる／次にやる／じっくり」で施策アイデアを付箋に。誰ができそうか、外に頼むこと、やめることも。",
    columns: [
      { key: "action", label: "施策アイデア",
        subs: ["すぐやる（〜3ヶ月）", "次にやる（〜6ヶ月）", "じっくり（〜1年）"] },
      { key: "team", label: "担当・体制",
        subs: ["できる人・やりたい人", "外部に頼むこと", "やめること"] }
    ],
    inputs: [
      { step: 1, label: "バリュープロポジション" }, { step: 2, label: "優先ターゲット" },
      { step: 3, label: "ペルソナ" }, { step: 4, label: "ポジショニング" },
      { step: 5, label: "ブランドコンセプト" }, { step: 6, label: "クリエイティブ要素" },
      { step: 7, label: "ファネル設計" }
    ],
    decision: { label: "アクションプラン（決定）", placeholder: "決まった施策一覧（担当・期限・優先度）を貼り付け" },
    buildPrompt(ctx) {
      const blocks = [1, 2, 3, 4, 5, 6, 7].map(s => priorBlock(ctx, s, [
        "", "バリュープロポジション", "優先ターゲット", "ペルソナ", "ポジショニング", "ブランドコンセプト", "クリエイティブ要素", "ファネル設計"
      ][s])).join("\n\n");
      return `${INTRO}

${sessionBlock(ctx, 8)}

${blocks}

# この工程で参加者が出した付箋（施策アイデア・担当・体制）
${stepNotesSection(ctx, 8)}

---

# 依頼
工程1〜7の結果を統合し、実行できる**アクションプラン**にしてください。参加者の施策アイデアを必ず拾い、足りない施策を補ってください。工程7の「これから追加する施策」と「やめる施策」も必ず反映してください。

1. **施策一覧**（Markdown表、10〜15 行）: No. / 施策 / 目的（どの工程・ファネル段階に効くか） / 担当（付箋の「できる人」を参考に。不明なら役割名） / 期限（今日から 3ヶ月・6ヶ月・1年 のどれか＋目安月） / 優先度（高・中・低） / KPI / 最初の一歩
2. **90日ロードマップ**: 週次〜月次で何を終わらせるか。
3. **やめること・外部に頼むこと**の整理。
4. **リスクと対策** 3 つ。

# 出力フォーマット
## 施策一覧
## 90日ロードマップ
## やめること・外部に頼むこと
## リスクと対策`;
    }
  }
];

export function getStep(id) {
  const n = Number(id);
  if (n === 1) return STEP1;
  return STEPS.find(s => s.id === n) || null;
}

export function stepUrl(code, step, forParticipant = false) {
  const n = Number(step);
  if (forParticipant) return n <= 1 ? `/room.html?code=${code}` : `/board.html?code=${code}&step=${n}`;
  return n <= 1 ? `/analyze.html?code=${code}` : `/step.html?code=${code}&step=${n}`;
}

/** Build the ctx object used by buildPrompt. */
export function makeCtx({ room, notes3c, stepNotesAll, dataMap }) {
  const data = (step, key) => {
    const d = dataMap[`${step}:${key}`];
    return d ? d.content : "";
  };
  return {
    room,
    notes3c: notes3c || [],
    stepNotes: step => (stepNotesAll || []).filter(n => n.step === Number(step)),
    data,
    prior: step => (data(step, "decision") || data(step, "result") || "").trim()
  };
}

// Column color class for a step's column index.
export function columnColor(idx) {
  return COLUMN_COLORS[idx % COLUMN_COLORS.length];
}

// Re-export for pages that need the 3C categories alongside.
export { CATEGORIES };
