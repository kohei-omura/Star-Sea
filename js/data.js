// ゲームデータ定義（キャラ・敵・章・報酬）。ロジックは持たない。
import { LOOKS } from './looks.js';
export const APP_VERSION = '4.2.1';

export const ATTR = {
  fire:    { n: '火', col: '#ff6a5c', deep: '#8d1f2a', lite: '#ffc2a8' },
  water:   { n: '水', col: '#43b6ff', deep: '#0f4a9c', lite: '#bfeaff' },
  wind:    { n: '風', col: '#4fd68a', deep: '#0f6b4a', lite: '#c9ffd9' },
  thunder: { n: '雷', col: '#ffc832', deep: '#9a5a05', lite: '#fff0b0' },
  light:   { n: '光', col: '#ffeeb0', deep: '#a8803a', lite: '#fffbe8' },
  dark:    { n: '闇', col: '#a77bff', deep: '#3f1f86', lite: '#e0d0ff' },
};
export const ATTRS = Object.keys(ATTR);
// key は value に弱い（火は水に弱い）
export const WEAK = { fire: 'water', water: 'thunder', thunder: 'wind', wind: 'fire', light: 'dark', dark: 'light' };
export const affinity = (atk, def) => WEAK[def] === atk ? 1.5 : (WEAK[atk] === def && atk !== 'light' && atk !== 'dark') ? 0.6 : 1;

// ── スキル ──────────────────────────────
// eff: nuke 倍率 / heal 割合 / convert 個数 / row 最下段 / change 属性変換 / buff 攻撃 / guard 軽減 / delay 遅延 / time 操作延長
const c = (o) => o;
export const CHARS = [
  // ★5
  c({ id: 0, r: 5, name: 'セレーネ', title: '月詠みの聖女', type: 'F', at: 'light', role: 'heal',
    sk: { n: '月華の祈り', need: 7, eff: [['heal', .5], ['change', 'dark']] }, ls: { n: '月光の加護', t: 'attr', at: ['light'], atk: 2.2, hp: 1.3 },
    prof: '星海の灯台で千年、星の歌を聴き続けてきた聖女。夜がこわい子には、内緒で月を少しだけ近づけてくれる。',
    lines: ['あなたの願い、星に届けましょう。', '今夜の星は、すこしおしゃべりですね。', '手を。……冷えていますよ。', 'あなたの隣にいると、夜が怖くなくなるの。'] }),
  c({ id: 1, r: 5, name: 'ノクス', title: '宵闇の剣士', type: 'M', at: 'dark', role: 'atk',
    sk: { n: '宵闇終焉', need: 8, eff: [['nuke', 22], ['delay', 1]] }, ls: { n: '夜の誓約', t: 'combo', c: 5, atk: 2.6, hp: 1 },
    prof: 'かつて星を斬った男。その罪を数えながら、いまは残った星を守るために剣を振るう。甘いものが好きなのは秘密。',
    lines: ['……闇は、俺が断つ。', '背中は任せろ。', '……見すぎだ。', 'お前のためなら、夜の果てまで剣を振るう。'] }),
  c({ id: 2, r: 5, name: 'アウローラ', title: '暁の歌姫', type: 'F', at: 'fire', role: 'atk',
    sk: { n: '暁光焔舞', need: 6, eff: [['convert', 7], ['buff', 1.4, 1]] }, ls: { n: '夜明けの喝采', t: 'attr', at: ['fire'], atk: 2.4, hp: 1.15 },
    prof: '夜明けを呼ぶ歌を持つ歌姫。百の町を巡っても、最前列でいちばん下手に手拍子をする人のことを覚えている。',
    lines: ['夜明けは、いつだって希望よ。', 'ねえ、次の曲はなにがいい？', 'ちゃんと寝た？ 声でわかるんだから。', 'あなたと見る朝日が、世界で一番きれい。'] }),
  c({ id: 3, r: 5, name: 'レオン', title: '白銀の盾騎士', type: 'M', at: 'light', role: 'tank',
    sk: { n: '白銀剣聖', need: 7, eff: [['row'], ['guard', .5, 2]] }, ls: { n: '白銀の誓い', t: 'all', atk: 1.5, hp: 1.6 },
    prof: '滅びた王国の最後の騎士。守れなかった名前を鎧の内側に刻み、もう一人も増やさないと決めている。',
    lines: ['君を守る盾になろう。', '疲れたなら、少し休もう。', '鎧の手入れ、手伝ってくれるのかい？', '君の笑顔が、俺の勝利条件だ。'] }),
  c({ id: 20, r: 5, name: 'ティアマリア', title: '潮騒の姫巫女', type: 'F', at: 'water', role: 'heal',
    sk: { n: '満ち潮の抱擁', need: 6, eff: [['heal', .35], ['convert', 6]] }, ls: { n: '海の調べ', t: 'attr', at: ['water'], atk: 2.3, hp: 1.25 },
    prof: '海の底の神殿で潮の満ち引きを司る姫巫女。はじめて見た地上の雨に、海が帰ってきたと泣いた。',
    lines: ['潮が、あなたを呼んでいました。', '波の音、耳をすませば聞こえますか？', '陸の甘味は罪深いですね……。', '満ち潮のように、あなたへ心が寄せていくの。'] }),
  c({ id: 21, r: 5, name: 'シルフィア', title: '翠風の弓姫', type: 'F', at: 'wind', role: 'atk',
    sk: { n: '千里翠箭', need: 7, eff: [['nuke', 16], ['time', 3, 2]] }, ls: { n: '風読みの眼', t: 'attr', at: ['wind'], atk: 2.4, hp: 1.15 },
    prof: '一矢で風の向きを変える森の弓姫。凛として見えるが、寝起きの髪だけは誰にも見せたことがない。',
    lines: ['風は、もう読めています。', 'こちらを。……いえ、なんでもありません。', '木の実、半分こにしましょう。', '私の矢は外れません。あなたへの想いも。'] }),
  c({ id: 22, r: 5, name: 'イヅナ', title: '雷霆の狐姫', type: 'F', at: 'thunder', role: 'atk',
    sk: { n: '紫電千鳥', need: 7, eff: [['change', 'wind'], ['buff', 1.6, 1]] }, ls: { n: '雷狐の舞', t: 'combo', c: 4, atk: 2.2, hp: 1.1 },
    prof: '雷を尾に宿す狐の姫。退屈が嫌いで、気に入った相手の肩にだけ小さな静電気を落とす。',
    lines: ['ふふ、しびれたかのう？', 'わらわを退屈させるでないぞ。', '尾は触るな。……少しだけじゃぞ。', 'そなたの隣は、雷より胸が騒ぐ。'] }),
  c({ id: 23, r: 5, name: 'ルナリア', title: '放課後の月', type: 'F', at: 'dark', role: 'sup',
    sk: { n: 'ムーンライト・ハグ', need: 6, eff: [['change', 'light'], ['guard', .35, 2]] }, ls: { n: '月下のきらめき', t: 'attr', at: ['dark'], atk: 2.2, hp: 1.35 },
    prof: '見た目は華やか、文字は達筆、約束の五分前には必ずいる。月の化身だと打ち明けても、誰も本気にしてくれない。',
    lines: ['やっほ、待ってたよ。', 'えへ、髪ちょっと巻いてみた。気づいた？', 'ちゃんとごはん食べてる？ はい、あーん。', '月ってね、ずっと同じ人を見てるんだよ。'] }),
  c({ id: 30, r: 5, name: 'ゼフィール', title: '天空の吟遊詩人', type: 'M', at: 'wind', role: 'sup',
    sk: { n: '蒼穹のアリア', need: 6, eff: [['convert', 6], ['time', 3, 2]] }, ls: { n: '風渡る詩', t: 'combo', c: 5, atk: 2.3, hp: 1.2 },
    prof: '雲の上の国から家出してきた元王子。竪琴ひとつで十の国の戦を止めたが、朝だけはどうしても起きられない。',
    lines: ['やあ。風の噂どおりの、いい瞳だ。', '一曲どうだい？ お代は笑顔で。', '……あと五分。いや、五小節だけ。', '世界中の歌を集めても、君の声には敵わないな。'] }),
  c({ id: 31, r: 5, name: 'イグニス', title: '焔獄の竜皇女', type: 'F', at: 'fire', role: 'tank',
    sk: { n: '竜皇の劫火', need: 8, eff: [['nuke', 18], ['guard', .4, 2]] }, ls: { n: '竜鱗の威光', t: 'attr', at: ['fire'], atk: 2.1, hp: 1.5 },
    prof: '火山を玉座とする竜の皇女。気に入った者には自分の鱗をくれる。落とし物ではないので、返すと本気で怒る。',
    lines: ['ひざまずくか、並び立つか。選べ。', '我の炎で焼いた肉だ。うまいぞ？', '鱗をやろう。……返すなよ。', '竜は生涯、ただひとりを守る。光栄に思え。'] }),
  // ★5 期間限定
  c({ id: 24, r: 5, lim: 1, name: 'ミラベル', title: '聖夜の雪姫', type: 'F', at: 'water', role: 'heal',
    sk: { n: 'ホワイト・ミラクル', need: 6, eff: [['heal', .45], ['convert', 7], ['guard', .3, 1]] }, ls: { n: '聖夜の祝福', t: 'attr', at: ['water'], atk: 2.6, hp: 1.4 },
    prof: '一年に一夜だけ、雪に願いをのせて配る冬の姫。渡しそびれた贈り物を、三百年ぶん屋根裏にしまっている。',
    lines: ['メリークリスマス。あなたの願い、届きましたよ。', '雪は冷たいけれど、見上げる人はあたたかいです。', 'ココア、ふたつ淹れちゃいました。', '来年も、その次の冬も。いちばん最初に会いに行きます。'] }),
  c({ id: 25, r: 5, lim: 1, name: 'カグヤ', title: '新春の月兎', type: 'F', at: 'light', role: 'atk',
    sk: { n: '初春・月兎千本突き', need: 7, eff: [['nuke', 20], ['buff', 1.5, 1]] }, ls: { n: '初日の出', t: 'attr', at: ['light'], atk: 2.7, hp: 1.2 },
    prof: '月から餅つきの修行にきた兎のお姫さま。杵の代わりに槍で突くので、町の臼はもう七つ割れている。',
    lines: ['あけましておめでとうございますっ！', 'おもち、いくつ食べます？ 十個？', '月では、はねた高さが礼儀なんですよ。', '今年の初夢も、来年の初夢も、あなたがいいです。'] }),
  c({ id: 26, r: 5, lim: 1, name: 'アストレア', title: '星剣の戦乙女', type: 'F', at: 'light', role: 'atk',
    sk: { n: '星剣・エクレール', need: 8, eff: [['nuke', 26], ['row']] }, ls: { n: '戦乙女の行進', t: 'combo', c: 5, atk: 2.9, hp: 1.15 },
    prof: '天の軍勢を率いた戦乙女の長。百戦無敗。ただし料理だけは、いまだ一勝もしていない。',
    lines: ['我が剣は、星の誓いとともに。', '背筋を。……よし、いい顔になった。', 'これは……卵焼きだ。黒いが、卵焼きだ。', '天に還る日が来ても、私はあなたの剣でありたい。'] }),
  c({ id: 27, r: 5, lim: 1, name: 'ロゼリア', title: '深紅の夜薔薇', type: 'F', at: 'dark', role: 'atk',
    sk: { n: 'クリムゾン・ワルツ', need: 7, eff: [['change', 'dark'], ['nuke', 14], ['heal', .15]] }, ls: { n: '夜薔薇の口づけ', t: 'attr', at: ['dark'], atk: 2.7, hp: 1.2 },
    prof: '薔薇の城にひとり住む吸血姫。血より、トマトジュースと誰かの昔話のほうが好き。',
    lines: ['ようこそ、わたくしの夜へ。', 'あら、首すじを隠さなくてもよくてよ。', '今夜のお話は？ 長いほうがいいわ。', '永遠なんて退屈だったの。あなたに会うまでは。'] }),
  c({ id: 28, r: 5, lim: 1, name: 'ソウリュウ', title: '蒼海の龍君', type: 'M', at: 'water', role: 'atk',
    sk: { n: '龍神槍・海嘯', need: 7, eff: [['row'], ['nuke', 16], ['delay', 1]] }, ls: { n: '龍君の逆鱗', t: 'attr', at: ['water'], atk: 2.7, hp: 1.2 },
    prof: '人の姿で陸に上がった若き龍神。万巻の書を読んだが、自動扉にはいまだに礼を言ってしまう。',
    lines: ['案ずるな。波は、俺に従う。', '人の世は面白い。扉が、ひとりでに開くとは。', '……雨だ。すまない、少し気が昂った。', 'お前の涙は、海より深く俺を沈める。……笑ってくれ。'] }),
  c({ id: 29, r: 5, lim: 1, name: 'ノア', title: '電脳の星歌姫', type: 'F', at: 'thunder', role: 'sup',
    sk: { n: 'オーバードライブ・ライブ', need: 6, eff: [['convert', 7], ['time', 4, 2], ['buff', 1.4, 1]] }, ls: { n: 'エレクトリック・ハート', t: 'combo', c: 6, atk: 3, hp: 1.1 },
    prof: '星間ネットで生まれた歌姫。感情は学習中。最近「さみしい」を覚えたので、通信が途切れると少し拗ねる。',
    lines: ['接続完了。ボクの声、聴こえてる？', '本日のセットリスト、キミ専用だよ！', '通信ラグ〇・二秒。……ちょっとさみしい。', 'この気持ち、辞書にないの。キミの名前で登録するね。'] }),
  // ★4
  c({ id: 4, r: 4, name: 'リリエル', title: '白翼の見習い天使', type: 'F', at: 'light', role: 'heal',
    sk: { n: '白翼の加護', need: 6, eff: [['heal', .4]] }, ls: { n: '天使の微笑', t: 'heart', atk: 1.6, hp: 1.3 },
    prof: '飛行試験に七回落ちた見習い天使。落ちるたび、誰かの上に落ちてその人を助けている。',
    lines: ['あなたを、守りたいの。', 'と、飛べます！ 今日はきっと！', '羽、ふわふわですよ？', '翼で、あなたを包んであげる。'] }),
  c({ id: 5, r: 4, name: 'フウカ', title: '花嵐の踊り子', type: 'F', at: 'wind', role: 'sup',
    sk: { n: '花嵐の舞', need: 5, eff: [['convert', 5]] }, ls: { n: '花びらの輪舞', t: 'attr', at: ['wind'], atk: 1.8, hp: 1.1 },
    prof: '踊ると花が咲く踊り子。足跡の花畑をたどれば、彼女がどこで転んだかまで分かってしまう。',
    lines: ['風に乗って、どこまでも。', '見て見て、新しい振り付け！', 'お花、髪につけてあげるね。', 'あなたと一緒なら、どんな遠くも怖くない。'] }),
  c({ id: 6, r: 4, name: 'ライカ', title: '紫電の配達人', type: 'F', at: 'thunder', role: 'atk',
    sk: { n: '紫電一閃', need: 6, eff: [['row'], ['time', 2, 1]] }, ls: { n: 'トップギア', t: 'attr', at: ['thunder'], atk: 1.8, hp: 1.1 },
    prof: '星海最速の配達人。遅刻はしたことがない。早く着きすぎて、差出人より先に届けたことはある。',
    lines: ['遅れないで、ついてきて。', '三秒で戻る！ ……ほらね。', '荷物？ ううん、会いにきただけ。', 'あなたの速さ、わたしが超えてみせる！'] }),
  c({ id: 7, r: 4, name: 'シエル', title: '蒼氷の令嬢', type: 'F', at: 'water', role: 'tank',
    sk: { n: '蒼氷の楯', need: 6, eff: [['guard', .5, 3]] }, ls: { n: '氷の矜持', t: 'attr', at: ['water'], atk: 1.7, hp: 1.3 },
    prof: '触れたものを凍らせてしまう令嬢。手袋の下で、いつか誰かと手をつなぐ練習をしている。',
    lines: ['冷たく見える？……ほんとは優しいの。', '紅茶がアイスティーになりましたわ。', '近い、です。溶けます。', 'あなたの前では、氷も溶けてしまう。'] }),
  c({ id: 8, r: 4, name: 'ガレオ', title: '獄炎の傭兵', type: 'M', at: 'fire', role: 'atk',
    sk: { n: '獄炎一閃', need: 7, eff: [['nuke', 15]] }, ls: { n: '焔の号令', t: 'attr', at: ['fire'], atk: 1.8, hp: 1.1 },
    prof: '報酬は後払い主義の傭兵。払えない村の仕事ばかり引き受け、仲間に帳簿を叱られている。',
    lines: ['この炎、見せてやる。', '飯だ。食わなきゃ勝てねえ。', 'ははっ、いい面構えだ。', 'お前の道は、俺が燃やして拓く。'] }),
  c({ id: 9, r: 4, name: 'ニーナ', title: '夢渡りの魔女', type: 'F', at: 'dark', role: 'sup',
    sk: { n: '夢幻の帳', need: 6, eff: [['delay', 2]] }, ls: { n: '夢見の香', t: 'attr', at: ['dark'], atk: 1.8, hp: 1.1 },
    prof: '人の夢を散歩する魔女。悪夢を見つけると、こっそり猫の夢に差し替えて帰る。',
    lines: ['いい夢、見せてあげる。', 'ふぁ……おはよう。まだ夜？', '昨日の夢、わたし出てたでしょ。', 'あなたの夢に、ずっと住んでいたいな。'] }),
  c({ id: 32, r: 4, name: 'マリーナ', title: '蒼海の女船長', type: 'F', at: 'water', role: 'atk',
    sk: { n: '全速前進！', need: 6, eff: [['row'], ['convert', 3]] }, ls: { n: '船長命令', t: 'attr', at: ['water'], atk: 1.8, hp: 1.1 },
    prof: '宝の地図を百枚持つ女船長。九十九枚は自分で描いた落書きだが、残り一枚が本物かもしれない。',
    lines: ['野郎ども……って、アンタだけか！', '宝は逃げねえ。だが夕飯は逃げる！', '船酔い？ 空でも見てな、すぐ治る。', '見つけちまったよ。アタシの、いちばんの宝。'] }),
  c({ id: 33, r: 4, name: 'ハルト', title: '雷鳴の機工士', type: 'M', at: 'thunder', role: 'atk',
    sk: { n: 'フルバースト', need: 7, eff: [['nuke', 13], ['time', 2, 1]] }, ls: { n: '整備は完璧', t: 'attr', at: ['thunder'], atk: 1.8, hp: 1.15 },
    prof: '壊れたものなら何でも直す機工士。直しすぎて、目覚まし時計が空を飛ぶようになった。',
    lines: ['よっ！ 調子はどう？ 見せて見せて！', 'ネジが一本余ったけど、まあ動くよ。', '徹夜明けの朝焼けって、最高だよね。', '君のそばだと心拍数が上がるんだ。これは直さないでおく。'] }),
  c({ id: 34, r: 4, name: 'ヨミ', title: '彼岸の死神見習い', type: 'F', at: 'dark', role: 'atk',
    sk: { n: '彼岸送り', need: 7, eff: [['nuke', 12], ['delay', 1]] }, ls: { n: '黄泉の灯', t: 'attr', at: ['dark'], atk: 1.9, hp: 1.05 },
    prof: '魂を刈るのが怖くて、いつも道案内だけして帰す死神見習い。成績は最下位、感謝状の数は一位。',
    lines: ['お、お迎えにあがりました……！ えっと、お散歩の。', '鎌、重いんです……。', '幽霊より、カエルのほうが怖いです。', 'あなたのお迎えだけは、百年先に延ばしておきますね。'] }),
  c({ id: 35, r: 4, name: 'シオン', title: '氷刃の剣客', type: 'M', at: 'water', role: 'tank',
    sk: { n: '氷華一刀', need: 6, eff: [['nuke', 9], ['guard', .4, 2]] }, ls: { n: '静水の構え', t: 'attr', at: ['water'], atk: 1.7, hp: 1.3 },
    prof: '雪深い里の剣客。寡黙で通っているが、猫の前でだけは声が一段高くなる。',
    lines: ['お初にお目にかかる。シオンと申す。', '冷えるだろう。羽織を貸そう。', '……猫だ。少し、待ってくれ。', 'この刃は冷たい。だが、君に差し出す手は違う。'] }),
  c({ id: 36, r: 4, name: 'ショコラ', title: 'お菓子の魔法使い', type: 'F', at: 'fire', role: 'heal',
    sk: { n: 'スイート・オーブン', need: 5, eff: [['heal', .3], ['convert', 3]] }, ls: { n: '焼きたての幸せ', t: 'attr', at: ['fire'], atk: 1.7, hp: 1.25 },
    prof: '杖の先でクッキーを焼く魔法使い。世界を救う呪文より、サクサクに焼ける呪文を先に覚えた。',
    lines: ['焼きたてだよっ！ あつあつのうちにどうぞ！', '呪文はね、「おいしくな〜れ」！', 'つまみ食い？ ……半分こなら許す！', 'いちばん甘いの、あげる。……わたしの、とくべつ。'] }),
  // ★3
  c({ id: 10, r: 3, name: 'ハナ', title: 'そよ風の薬草師', type: 'F', at: 'wind', role: 'sup',
    sk: { n: 'そよ風の調合', need: 5, eff: [['convert', 4]] }, ls: { n: '森の息吹', t: 'attr', at: ['wind'], atk: 1.5, hp: 1.1 },
    prof: '森の薬草師。苦い薬ほど効くと信じていて、患者はみんな治るより先に走って逃げる。',
    lines: ['えへへ、よろしくね。', 'お薬、甘くしてみました！ ……たぶん。', 'いい風だね。', 'あなたといると、自然と笑っちゃう。'] }),
  c({ id: 11, r: 3, name: 'ミオ', title: '波音の少女', type: 'F', at: 'water', role: 'heal',
    sk: { n: '波紋の癒し', need: 5, eff: [['heal', .3]] }, ls: { n: 'さざ波', t: 'attr', at: ['water'], atk: 1.5, hp: 1.1 },
    prof: '港町の灯台守の娘。ひろった貝殻には、ひとつずつ名前と誕生日がついている。',
    lines: ['海、見に行こうよ。', 'この貝はね、ポチっていうの。', '潮のにおい、すき？', 'あなたと見た海、ずっと忘れない。'] }),
  c({ id: 12, r: 3, name: 'アカネ', title: '灯火の見習い', type: 'F', at: 'fire', role: 'atk',
    sk: { n: '火の粉舞', need: 6, eff: [['nuke', 9]] }, ls: { n: '灯火', t: 'attr', at: ['fire'], atk: 1.5, hp: 1.1 },
    prof: '提灯屋の一人娘。迷った人を家まで送るのが得意で、帰り道に自分が迷う。',
    lines: ['あったかいの、好き。', '暗い道は、アタシにまかせて！', 'おなかすいた〜。', 'あなたの手、あったかいね。'] }),
  c({ id: 13, r: 3, name: 'ソラ', title: '陽だまりの写真家', type: 'F', at: 'light', role: 'sup',
    sk: { n: '陽だまり', need: 6, eff: [['time', 3, 2]] }, ls: { n: 'ひなたの時間', t: 'all', atk: 1.25, hp: 1.25 },
    prof: '空ばかり撮る写真家。一枚だけ、空じゃない写真を大切に持ち歩いているらしい。',
    lines: ['今日も、いい天気。', 'はい、チーズ！', '雲の形、クジラに見えない？', 'あなたが、わたしの晴れ間だよ。'] }),
  c({ id: 14, r: 3, name: 'ゼン', title: '雷影の忍', type: 'M', at: 'thunder', role: 'atk',
    sk: { n: '雷光残影', need: 6, eff: [['row']] }, ls: { n: '影走り', t: 'attr', at: ['thunder'], atk: 1.5, hp: 1.1 },
    prof: '無口な忍。気配を消しすぎて、集合写真のほとんどで「欠席」扱いになっている。',
    lines: ['……油断するな。', '……いた。最初から、いた。', '……茶だ。飲め。', 'お前の背中は、俺が守る。'] }),
  c({ id: 15, r: 3, name: 'ニャル', title: '影縫いの黒猫', type: 'cat', at: 'dark', role: 'atk',
    look: { hair: '#3a3650', tip: '#5b5480', eye: '#ffd24a', c2: '#ffd97a' },
    sk: { n: '影縫い', need: 5, eff: [['delay', 1]] }, ls: { n: '猫の気まぐれ', t: 'attr', at: ['dark'], atk: 1.5, hp: 1.1 },
    prof: '影の中で昼寝する黒猫。九つの命のうち、三つは高い棚から降りるのに使った。',
    lines: ['……なーお。なでて、いいよ。', 'にゃ。おなか、すいた。', '……ぐるる。', 'ごろごろ……君のそばが一番だにゃ。'] }),
  c({ id: 16, r: 3, name: 'ステラ', title: '願い星のかけら', type: 'star', at: 'light', role: 'heal',
    look: { hair: '#ffd458', tip: '#fff2b0', eye: '#4a3a20', c2: '#ff9e7a' },
    sk: { n: '願い星', need: 5, eff: [['heal', .25]] }, ls: { n: 'きらきらの導き', t: 'attr', at: ['light'], atk: 1.5, hp: 1.1 },
    prof: '空から落ちてきた小さな星。あなたを最初に見つけた、旅の案内役。',
    lines: ['きらきら〜、願いごとは？', 'オラクル、こっちこっち！', 'ボク、落ちたんじゃなくて着地だよ！', '君の願い、ぜんぶ叶えてあげる☆'] }),
  c({ id: 17, r: 3, name: 'プル', title: 'ぷるぷる海しずく', type: 'slime', at: 'water', role: 'tank',
    look: { hair: '#4fc0ff', tip: '#bfeeff', eye: '#123a63', c2: '#ffffff' },
    sk: { n: 'ぷるんバリア', need: 5, eff: [['guard', .35, 2]] }, ls: { n: 'ぷるぷるボディ', t: 'all', atk: 1.1, hp: 1.4 },
    prof: '海のしずくが寝ぼけて生まれた。つつくと喜ぶが、三回目でちょっと怒る。',
    lines: ['ぷるるん♪', 'ぷ？', 'ぷるー……（ねむい）', 'ぷにぷに……君のこと、大好きぷる。'] }),
  c({ id: 18, r: 3, name: 'ピヨ', title: '若葉のひな鳥', type: 'bird', at: 'wind', role: 'atk',
    look: { hair: '#86e08f', tip: '#dcffd0', eye: '#23402a', c2: '#ffb03a' },
    sk: { n: '羽ばたき', need: 5, eff: [['row']] }, ls: { n: 'はじめての空', t: 'attr', at: ['wind'], atk: 1.5, hp: 1.1 },
    prof: '伝説の霊鳥の卵から出てきた、ふつうのひな鳥。本人は伝説のつもりでいる。',
    lines: ['ぴよっ！', 'ぴーよぴよ！（えへん）', 'ぴ……zzz', 'ぴよぴよ♪ いつも一緒に飛ぼうね。'] }),
  c({ id: 19, r: 3, name: 'クロネ', title: '宵の手招き', type: 'F', at: 'dark', role: 'sup',
    sk: { n: '宵の手招き', need: 6, eff: [['nuke', 8], ['heal', .1]] }, ls: { n: '夜のささやき', t: 'attr', at: ['dark'], atk: 1.5, hp: 1.1 },
    prof: '夜の古書店の店番。お客が来ない夜は、本の中の人とおしゃべりをしている。',
    lines: ['……そばに、いて。', 'この本、あなたに似合う。', '……猫じゃ、ないよ？', 'あなたの影に、隠れていたいの。'] }),
  c({ id: 37, r: 3, name: 'ツムギ', title: '星図の見習い学者', type: 'F', at: 'light', role: 'sup',
    sk: { n: '星図の導き', need: 6, eff: [['change', 'light']] }, ls: { n: '予習復習', t: 'all', atk: 1.3, hp: 1.2 },
    prof: '星の地図をつくる見習い学者。眼鏡をなくすと星が倍に見えるので、それはそれで気に入っている。',
    lines: ['はじめまして。あなたの星座、調べてもいいですか？', '仮説その三、今日はいいことがあります。', '眼鏡、どこ……あ、頭の上でした。', '新しい星を見つけたら、あなたの名前をつけたいです。'] }),
  c({ id: 38, r: 3, name: 'リン', title: '疾風の一匹狼', type: 'F', at: 'wind', role: 'atk',
    sk: { n: 'ハウリング・ラッシュ', need: 6, eff: [['nuke', 9]] }, ls: { n: '風を切る', t: 'attr', at: ['wind'], atk: 1.5, hp: 1.1 },
    prof: '一匹狼を名乗る走り屋。しっぽは正直なので、うれしいことは全部ばれている。',
    lines: ['ついてこれる？ ボク、速いよ。', 'しっぽ？ 振ってない。風だよ、風。', '競争しよ。負けたほうがアイスね。', 'ひとりが好きだったのに。キミのせいだからね。'] }),
  c({ id: 39, r: 3, name: 'ダイゴ', title: '炎の料理番', type: 'M', at: 'fire', role: 'heal',
    sk: { n: '特盛り・元気飯', need: 5, eff: [['heal', .28]] }, ls: { n: '腹が減っては', t: 'attr', at: ['fire'], atk: 1.4, hp: 1.25 },
    prof: '旅の一座の料理番。どんな大げんかも、大鍋ひとつで仲直りさせてきた。',
    lines: ['おう、腹は減ってないか！', 'おかわりは自由だ。遠慮はするな！', '焦げ？ そこが一番うまいんだ。', 'お前の「うまい」が聞けりゃ、俺は一生台所に立てる。'] }),
];
for (const c of CHARS) if (LOOKS[c.id]) c.av = LOOKS[c.id];
const CMAP = new Map(CHARS.map(x => [x.id, x]));
export const charById = (id) => CMAP.get(+id);

export const ROLE = { atk: '攻撃', heal: '回復', tank: '防御', sup: '支援' };
const BASE = { lim: { hp: 450, atk: 125, rcv: 66 }, 5: { hp: 420, atk: 118, rcv: 62 }, 4: { hp: 340, atk: 94, rcv: 50 }, 3: { hp: 270, atk: 74, rcv: 40 } };
const RMOD = { atk: [.92, 1.18, .7], heal: [1, .9, 1.6], tank: [1.4, .86, .9], sup: [1.05, 1, 1.1] };
export const LV_CAP = (lb) => 50 + lb * 6;           // 限界突破 0〜5 → Lv50〜80
export function statsOf(ch, own) {
  const lv = own?.lv || 1, lb = own?.lb || 0, tr = own?.tr || 0, bond = own?.bond || 0;
  const k = (1 + (lv - 1) * .085) * (1 + lb * .06) * (1 + tr * .01) * (1 + bond * .01);
  const b = BASE[ch.lim ? 'lim' : ch.r], m = RMOD[ch.role];
  const hp = Math.round(b.hp * m[0] * k), atk = Math.round(b.atk * m[1] * k), rcv = Math.round(b.rcv * m[2] * k);
  return { hp, atk, rcv, pow: Math.round(hp / 4 + atk * 2 + rcv * 1.5) };
}
export const lvCost = (lv) => ({ coin: Math.round(60 * Math.pow(lv, 1.42)), dust: Math.round(4 * Math.pow(lv, 1.18)) });

export function effText(e, at) {
  const a = ATTR[at].n;
  switch (e[0]) {
    case 'nuke': return `敵に攻撃力×${e[1]}の${a}ダメージ`;
    case 'heal': return `HPを${Math.round(e[1] * 100)}%回復`;
    case 'convert': return `ランダムな星${e[1]}個を${a}に変える`;
    case 'row': return `最下段を${a}に変える`;
    case 'change': return `${ATTR[e[1]].n}の星をすべて${a}に変える（無ければランダム5個）`;
    case 'buff': return `${e[2]}ターン、攻撃力${e[1]}倍`;
    case 'guard': return `${e[2]}ターン、受けるダメージ${Math.round(e[1] * 100)}%減`;
    case 'delay': return `敵の攻撃を${e[1]}ターン遅らせる`;
    case 'time': return `${e[2]}ターン、操作時間+${e[1]}秒`;
  }
  return '';
}
export const skText = (ch) => ch.sk.eff.map(e => effText(e, ch.at)).join('。');
export function lsText(ls) {
  const hp = ls.hp > 1 ? `、HP${ls.hp}倍` : '';
  if (ls.t === 'attr') return `${ls.at.map(a => ATTR[a].n).join('・')}属性の攻撃力${ls.atk}倍${hp}`;
  if (ls.t === 'combo') return `${ls.c}コンボ以上で攻撃力${ls.atk}倍${hp}`;
  if (ls.t === 'heart') return `ハートを消すと攻撃力${ls.atk}倍${hp}`;
  return `全員の攻撃力${ls.atk}倍${hp}`;
}

// ── 章とステージ ─────────────────────────
export const CHAPTERS = [
  { id: 1, name: '風哭きの浮島', at: 'wind', env: 'wind', mobs: ['mush', 'bat', 'jelly'], mid: 'golem', boss: 'bat', bossName: '嵐翼ヴェルガ', names: ['はじまりの草原', '風車の丘', '迷い羽の谷', '門番の石像', '雲の吊り橋', '鳴かない森', '嵐の入り口', '風哭きの頂'] },
  { id: 2, name: '紅蓮の火口', at: 'fire', env: 'fire', mobs: ['mush', 'golem', 'bat'], mid: 'knight', boss: 'dragon', bossName: '炎竜イグナード', names: ['灰の街道', '燃える市場', '熔岩の川', '焼けた騎士', '赤い洞窟', '火の粉の階段', '竜の寝息', '紅蓮の火口'] },
  { id: 3, name: '蒼き潮の神殿', at: 'water', env: 'water', mobs: ['jelly', 'spirit', 'mush'], mid: 'golem', boss: 'serpent', bossName: '海蛇リヴァイエ', names: ['引き潮の浜', '珊瑚の回廊', '泡の庭', '沈んだ番人', '歌う海溝', '真珠の間', '渦の祭壇', '蒼き潮の神殿'] },
  { id: 4, name: '雷鳴の機塔', at: 'thunder', env: 'thunder', mobs: ['golem', 'spirit', 'bat'], mid: 'knight', boss: 'golem', bossName: '機神トールム', names: ['錆びた改札', '歯車の街', '帯電の廊下', '自動騎士', '無人の管制室', '避雷針の森', '塔の心臓', '雷鳴の機塔'] },
  { id: 5, name: '宵闇の星廟', at: 'dark', env: 'dark', mobs: ['spirit', 'knight', 'jelly'], mid: 'reaper', boss: 'reaper', bossName: '葬星のモルス', names: ['名もなき墓標', '黒い花畑', '忘却の橋', '灯りを刈る者', '逆さの回廊', '泣く鐘楼', '最後の灯', '宵闇の星廟'] },
  { id: 6, name: '星海の果て', at: 'light', env: 'light', mobs: ['spirit', 'knight', 'dragon'], mid: 'serpent', boss: 'eater', bossName: '星喰いアステリオン', names: ['光の渚', '星屑の砂漠', '時の止まる丘', '白き大蛇', '願いの墓場', '星の胎内', '最後の星座', '星海の果て'] },
];
export const MOB_NAMES = { mush: 'ほしだけ', bat: 'よいこうもり', jelly: 'ただよいクラゲ', golem: '石くれゴーレム', spirit: '結晶の精', knight: 'うつろの騎士', dragon: '幼き竜', reaper: '灯刈り', serpent: '白き大蛇', eater: '星喰い' };
// 敵の強さの曲線（n=通し番号）。tests/balance.mjs で勝率を確認して調整する
export const hpAt = (n) => 1750 * Math.pow(1.05, n) * (1 + n * .008) * (n >= 8 ? 1.3 : 1), atAt = (n) => 205 * Math.pow(1.038, n) * (n >= 8 ? 1.3 : 1);
export const STAGES = [];
CHAPTERS.forEach((ch, ci) => ch.names.forEach((nm, si) => {
  const n = ci * 8 + si;                                  // 通し番号 0..47
  const boss = si === 7, mid = si === 3;
  const hpB = hpAt(n), atB = atAt(n) * (n < 3 ? .6 : 1);
  const waves = [];
  const wn = boss ? 3 : si === 0 && ci === 0 ? 2 : mid ? 2 : 2 + (si > 4 ? 1 : 0);
  for (let w = 0; w < wn; w++) {
    const last = w === wn - 1, isB = last && (boss || mid);
    const kind = isB ? (boss ? ch.boss : ch.mid) : ch.mobs[(si + w) % ch.mobs.length];
    const at = isB || w % 2 === 0 ? ch.at : ['wind', 'fire', 'water', 'thunder', 'dark', 'light'][(n + w * 2) % 6];
    const k = isB ? (boss ? 3.4 : 2.1) : 1;
    const gim = [];
    if (isB && boss) { gim.push(['junk', 2 + Math.min(3, ci)]); if (ci >= 1) gim.push(['rage', 1.5]); if (ci >= 2) gim.push(['barrier', 3 + (ci >= 4 ? 1 : 0)]); if (ci >= 3) gim.push(['regen', .06]); }
    else if (mid && isB) { if (ci >= 1) gim.push(['junk', 2]); if (ci >= 3) gim.push(['barrier', 3]); }
    waves.push({ kind, at, boss: isB, big: isB && boss, name: isB && boss ? ch.bossName : isB ? '強敵・' + MOB_NAMES[kind] : MOB_NAMES[kind], hp: Math.round(hpB * k), atk: Math.round(atB * (isB ? 1.55 : 1)), cd: isB ? 2 : 2 + ((n + w) % 2), gim });
  }
  STAGES.push({ id: n, ch: ci, no: `${ci + 1}-${si + 1}`, name: nm, env: ch.env, waves, boss, mid,
    par: wn * 3 + (boss ? 5 : mid ? 3 : 1), combo: Math.min(7, 4 + Math.floor(n / 12)), rec: Math.round(700 * Math.pow(1.062, n)),
    reward: { gem: boss ? 300 : mid ? 100 : 50, coin: Math.round(400 * Math.pow(1.085, n)), dust: Math.round(26 * Math.pow(1.068, n)) } });
}));

// 曜日ダンジョン（日〜土）
export const DAILY = [
  { at: 'light', n: '光の日曜' }, { at: 'dark', n: '月影の月曜' }, { at: 'fire', n: '炎の火曜' }, { at: 'water', n: '流水の水曜' }, { at: 'wind', n: '若葉の木曜' }, { at: 'thunder', n: '黄金の金曜' }, { at: 'dark', n: '深淵の土曜' },
];
export function dailyStage(tier, day) {
  const d = DAILY[day], n = [4, 18, 34][tier], kinds = ['spirit', 'jelly', 'golem'];
  return { id: 'd' + tier, daily: tier, no: ['初級', '中級', '上級'][tier], name: d.n, env: d.at, par: 9, combo: 5, rec: Math.round(700 * Math.pow(1.062, n)),
    waves: [0, 1, 2].map(w => ({ kind: kinds[w], at: d.at, boss: w === 2, name: w === 2 ? '宝守・' + MOB_NAMES[kinds[w]] : MOB_NAMES[kinds[w]], hp: Math.round(hpAt(n) * (w === 2 ? 1.8 : .8)), atk: Math.round(atAt(n) * (w === 2 ? 1.3 : .9)), cd: 2, gim: [] })),
    reward: { gem: 0, coin: [2500, 9000, 26000][tier], dust: [160, 520, 1400][tier] } };
}
// 星塔（無限に続く）
export function towerStage(f) {
  const kinds = ['mush', 'bat', 'jelly', 'golem', 'spirit', 'knight', 'reaper', 'dragon', 'serpent'];
  const n = f * 1.12, at = ATTRS[(f * 5 + 1) % 6], boss = f % 5 === 0;
  const gim = []; if (boss) gim.push(['junk', 2 + Math.min(4, Math.floor(f / 10))]); if (f >= 10 && boss) gim.push(['barrier', f >= 40 ? 5 : f >= 25 ? 4 : 3]); if (f >= 15 && f % 3 === 0) gim.push(['rage', 1.5]);
  return { id: 't' + f, tower: f, no: f + 'F', name: boss ? '番人の間' : '星の階', env: ['wind', 'fire', 'water', 'thunder', 'dark', 'light'][Math.floor((f - 1) / 5) % 6], par: 6, combo: 5, rec: Math.round(700 * Math.pow(1.062, n)),
    waves: [{ kind: boss && f % 25 === 0 ? 'eater' : kinds[(f * 3) % kinds.length], at, boss, big: f % 25 === 0, name: boss ? `${f}階の番人` : MOB_NAMES[kinds[(f * 3) % kinds.length]], hp: Math.round(hpAt(n) * 1.25 * (boss ? 1.9 : 1)), atk: Math.round(atAt(n) * 1.06 * (boss ? 1.35 : 1)), cd: 2, gim }],
    reward: { gem: boss ? 150 : 30, coin: Math.round(500 * Math.pow(1.07, f)), dust: Math.round(30 * Math.pow(1.055, f)) } };
}

// ── 召喚 ─────────────────────────────
export const GACHA = { cost: 100, r5: 3, r4: 17, pity: 60, pickup: .5 };
export const BANNERS = [
  { name: '潮騒の星譚', pick: [20, 30] }, { name: '翠風と月影', pick: [21, 1] }, { name: '紫電は竜と舞う', pick: [22, 31] }, { name: 'はじまりの祈り', pick: [0, 23] }, { name: '白銀と黎明', pick: [3, 2] },
];
// 期間限定：開始[月,日]〜終了[月,日]の終わりまで（端末の日付）。年をまたぐものは終了が開始より前になる
export const LIMITED = [
  { id: 24, name: '聖夜の奇跡', at: [[12, 11], [12, 31]] }, { id: 25, name: '月兎の初春', at: [[1, 1], [1, 20]] }, { id: 27, name: '深紅の夜薔薇', at: [[2, 1], [2, 20]] }, { id: 29, name: '電脳ステージ開幕', at: [[3, 10], [3, 31]] }, { id: 26, name: '星剣の戦乙女', at: [[4, 14], [5, 6]] },
  { id: 28, name: '蒼海の覇者', at: [[7, 7], [7, 31]] }, { id: 24, name: '真夏の夜の雪', at: [[8, 8], [8, 25]] }, { id: 25, name: '月見の宴', at: [[9, 10], [9, 30]] }, { id: 27, name: '仮面舞踏会', at: [[10, 13], [10, 31]] }, { id: 29, name: '電脳アンコール', at: [[11, 11], [11, 25]] },
];

export const LOGIN = [{ gem: 200 }, { coin: 3000 }, { gem: 200 }, { dust: 200 }, { gem: 300 }, { coin: 8000 }, { gem: 1000 }];
export const DAILIES = [
  { k: 'login', n: 'ログインする', t: 1, gem: 20 }, { k: 'win', n: 'バトルに3回勝つ', t: 3, gem: 40 }, { k: 'combo', n: '合計50コンボする', t: 50, gem: 30 },
  { k: 'lvup', n: '仲間を3回強化する', t: 3, gem: 30 }, { k: 'play', n: '進軍か育成を1回遊ぶ', t: 1, gem: 40 }, { k: 'fortune', n: '星占いをする', t: 1, gem: 20 },
];
export const ACHIEVE = [
  { k: 'stage', n: 'ストーリーをクリア', steps: [4, 8, 16, 24, 32, 40, 48], gem: [200, 300, 300, 300, 400, 400, 1000], u: 'ステージ' },
  { k: 'stars', n: '星の証を集める', steps: [10, 30, 60, 100, 144], gem: [100, 200, 300, 500, 1000], u: '個' },
  { k: 'chars', n: '仲間を集める', steps: [6, 10, 15, 20, 24, 32, 40], gem: [100, 200, 300, 500, 1000, 1000, 1500], u: '人' },
  { k: 'tower', n: '星塔を登る', steps: [5, 10, 20, 30, 50], gem: [100, 200, 300, 500, 1000], u: '階' },
  { k: 'maxCombo', n: '1ターンの最大コンボ', steps: [5, 7, 10, 13], gem: [100, 200, 300, 500], u: 'コンボ' },
  { k: 'march', n: '進軍で撃破', steps: [100, 500, 2000, 6000], gem: [100, 200, 300, 500], u: '体' },
  { k: 'maxLv', n: '仲間の最高レベル', steps: [10, 20, 40, 60, 80], gem: [100, 150, 200, 300, 500], u: 'Lv' },
];
